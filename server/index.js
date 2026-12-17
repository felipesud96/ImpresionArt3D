import http from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {join, resolve, extname} from 'node:path';
import {randomBytes, createHmac, timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseSnapshot, READ_RANGES, findEmptyRow, requireNumber, fmtDate, ensureText, safeChoice, cellWrites} from './schema.js';
import {readRanges, writeCells} from './google.js';
import {makeDemoStore} from './demo.js';
import {readExtraEntries,appendExtra,setupExtras,enhanceSnapshot} from './extras.js';
import {readProductMedia, mergeProductMedia, upsertProductMedia} from './media.js';
import {uploadProductImage} from './cloudinary.js';
import {readVariantRecords,withVariants,saveVariantRecord} from './variants.js';
import {readCategories,withCategories,saveCategory,normalizeCategory} from './categories.js';
import {readPackaging,packagingRecord,writePackagingRecord,withPackaging} from './packaging.js';
import {quote} from './quote.js';
import {businessInsights,priceGuidance} from './insights.js';
import {readFrozenCosts,freezeCost,saveFrozenCost,withFrozenCosts} from './costs.js';
import {postgresApi} from './postgres-api.js';
import {clientIp} from './client-ip.js';
import {publicCatalog} from '../public/phase3-commercial.js';
import {readDatabase,saveInitialSnapshot,databaseIsConfigured} from './postgres-storage.js';
import {createImportedState,projectDatabaseState} from './postgres-state.js';
import {compareMigration,migrationSummary} from './migration-audit.js';
import {validateProductCode} from './product-code.js';
import {store3dModel} from './model-storage.js';

const PORT=Number(process.env.PORT||10000);
const DEMO=(process.env.DEMO_MODE||'true').toLowerCase()==='true';
const DATA_BACKEND=String(process.env.DATA_BACKEND||'sheets').toLowerCase();
if(!['sheets','postgres'].includes(DATA_BACKEND))throw new Error('DATA_BACKEND solo admite sheets o postgres.');
const PASSWORD=process.env.APP_PASSWORD||'';
const USER=process.env.APP_USER||'admin';
const SECRET=process.env.SESSION_SECRET||(DEMO?randomBytes(32).toString('hex'):'');
const PUBLIC=resolve(fileURLToPath(new URL('../public', import.meta.url)));
const STATUS=['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado','Cancelado'];
const REASONS=['Prueba','Impresión fallida','Soportes / purga','Calibración','Otro'];
const PAYMENT=['Pendiente','Pagado','Abono'];
const BUY_CATEGORIES=['Filamento','Insumos','Equipo','Herramientas','Otros'];
const todayChile=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const lock=fn=>{const wrapper=async()=>{try{return await fn()}finally{realSnapshotCache=null}};const next=writeLock.then(wrapper,wrapper);writeLock=next.catch(()=>{});return next};
const SAMESITE='SameSite=Strict; Path=/; HttpOnly';
const demoStores=new Map();
const attempts=new Map();
let writeLock=Promise.resolve(),realSnapshotCache=null;

function pruneAttempts(now){
  if(attempts.size<500)return;
  for(const [ip,list] of attempts){if(!list.some(t=>t>now-600000))attempts.delete(ip)}
}
function error(message,status=400){return Object.assign(new Error(message),{status});}
function secureCompare(a,b){const aa=Buffer.from(a||''),bb=Buffer.from(b||'');return aa.length===bb.length&&timingSafeEqual(aa,bb);}
function sign(str){return createHmac('sha256',SECRET).update(str).digest('base64url')}
function cookie(req,name){const raw=req.headers.cookie||'';return raw.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||''}
function issueSession(res,token){res.setHeader('Set-Cookie',`pive_s=${token}; ${SAMESITE}; Max-Age=604800${process.env.NODE_ENV==='production'?'; Secure':''}`)}
function session(req){const str=cookie(req,'pive_s'),i=str.lastIndexOf('.');if(i<1||!SECRET)return null;const body=str.slice(0,i),signature=str.slice(i+1);if(!secureCompare(signature,sign(body)))return null;try{const obj=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));if(!obj.id||!obj.exp||obj.exp<Date.now())return null;return obj}catch{return null}}
function newSession(res){const obj={id:randomBytes(18).toString('hex'),exp:Date.now()+7*864e5};const data=Buffer.from(JSON.stringify(obj)).toString('base64url');issueSession(res,`${data}.${sign(data)}`);return obj}
function csrf(session){return sign('csrf/'+session.id)}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
async function body(req,max=15_000_000){let txt='';for await(const chunk of req){txt+=chunk;if(txt.length>max)throw error('Solicitud demasiado grande.',413)}try{return JSON.parse(txt||'{}')}catch{throw error('JSON inválido.') }}
function verifyOrigin(req){const origin=req.headers.origin;if(!origin)return;const h=req.headers['x-forwarded-host']||req.headers.host;let url;try{url=new URL(origin)}catch{throw error('Origen inválido.',403)}if(url.host!==h)throw error('Origen no autorizado.',403)}
function applyDemoStudioAction(store,action,input){
 const studio=store.modelStudio||(store.modelStudio={templates:[],jobs:[]});
 if(action==='save-3d-template'){
  const name=String(input.name||'').trim().slice(0,100),filePath=String(input.filePath||'');
  if(!name||!/^templates\/[a-f0-9-]+\.(3mf|stl)$/i.test(filePath))throw error('La plantilla necesita nombre y archivo 3D privado válido.');
  if(!['custom','standard'].includes(input.mode))throw error('Modalidad inválida.');
  const code=String(input.code||'').trim().slice(0,40);if(code&&studio.templates.some(t=>t.code===code))throw error('Ya existe una plantilla con ese código.',409);
  const entry={...input,id:randomBytes(16).toString('hex'),code,engineStatus:'pending-geometry-engine',createdAt:new Date().toISOString()};studio.templates.push(entry);return entry;
 }
 if(action==='create-3d-job'){
  const template=studio.templates.find(t=>t.id===input.templateId);if(!template)throw error('Plantilla no encontrada.',404);
  const entry={...input,id:randomBytes(16).toString('hex'),templateName:template.name,status:'Pendiente de revisión',gcodePath:null,engineStatus:'pending-geometry-engine',createdAt:new Date().toISOString()};studio.jobs.push(entry);return entry;
 }
 const job=studio.jobs.find(j=>j.id===input.id);if(!job)throw error('Trabajo no encontrado.',404);
 const allowed={'Pendiente de revisión':['Aprobado'],'Aprobado':['Listo para laminar'],'Listo para laminar':['Pendiente de envío']};if(!allowed[job.status]?.includes(input.status))throw error('Transición no permitida.',409);
 job.status=input.status;return job;
}
function getStore(session){let v=demoStores.get(session.id);if(!v){if(demoStores.size>500){const first=demoStores.keys().next().value;demoStores.delete(first)}v={expires:Date.now()+864e5,store:Object.assign(makeDemoStore(),{extraRows:[],variantRows:[],packagingRows:[],frozenCosts:[],categoryRows:[]})};demoStores.set(session.id,v)}v.expires=Date.now()+864e5;return v.store}
function access(req,res,route){if(!DEMO&&!PASSWORD)throw error('Configura APP_PASSWORD para habilitar la aplicación.',503);if(!DEMO&&!SECRET)throw error('Configura SESSION_SECRET.',503);let obj=session(req);if(DEMO&&!obj)obj=newSession(res);if(!obj)throw error('Inicia sesión para continuar.',401);if(req.method!=='GET'&&req.method!=='HEAD'){
 verifyOrigin(req);if(!secureCompare(req.headers['x-csrf-token']||'',csrf(obj)))throw error('La sesión expiró. Recarga la página.',403);
}return obj;}
async function snapshot(sess){
 if(DEMO){
  const store=getStore(sess);
  return businessInsights(withCategories(withPackaging(withFrozenCosts(withVariants(enhanceSnapshot({...store.snapshot(),mode:'demo'},{enabled:true,entries:store.extraRows}),{enabled:true,entries:store.variantRows}),{enabled:true,entries:store.frozenCosts}),{enabled:true,records:store.packagingRows}),{enabled:true,entries:store.categoryRows}));
 }
 if(realSnapshotCache&&Date.now()-realSnapshotCache.time<7000)return realSnapshotCache.data;
 const [ranges,extras,media,variants,packaging,costs,categories]=await Promise.all([
  readRanges(READ_RANGES),readExtraEntries(),readProductMedia(),readVariantRecords(),readPackaging(),readFrozenCosts(),readCategories()
 ]);
 const parsed=parseSnapshot(ranges);
 const base={...parsed,products:mergeProductMedia(parsed.products,media),mode:'real',sheetUrl:`https://docs.google.com/spreadsheets/d/${encodeURIComponent(process.env.GOOGLE_SHEET_ID||'')}/edit`};
 const data=businessInsights(withCategories(withPackaging(withFrozenCosts(withVariants(enhanceSnapshot(base,extras),variants),costs),packaging),categories));
 realSnapshotCache={time:Date.now(),data};
 return data;
}
async function updateProductCategory(code,value,sess){
 const current=await snapshot(sess);
 const product=current.products.find(p=>p.code.toUpperCase()===String(code).toUpperCase());
 if(!product)throw error('No se encontró ese producto.',404);
 const baseCode=product.baseCode||product.code,category=normalizeCategory(value);
 if(DEMO){
  const entries=getStore(sess).categoryRows;
  const index=entries.findIndex(x=>x.code.toUpperCase()===baseCode.toUpperCase());
  const record={code:baseCode,category,updatedAt:new Date().toISOString()};
  if(index<0)entries.push(record);else entries[index]=record;
  return {code:baseCode,category:category||'Sin categoría'};
 }
 return saveCategory(baseCode,category);
}

async function recordExtra(type,data,options,session){
 if(DEMO){const store=getStore(session);const entry={type,id:String(options?.id||randomBytes(12).toString('hex')),date:options?.date||todayChile(),data,amount:options?.amount||0,month:(options?.date||todayChile()).slice(0,7)};store.extraRows.push(entry);return entry;}
 return appendExtra(type,data,options);
}

function colorChoices(current){return current.inventory.map(x=>x.color)}
function optionalNumber(v,label,max){return v===''||v==null?0:requireNumber(v,label,{allowZero:true,max})}
function validateProduct(payload,current,{editingCode=null}={}){
 const code=validateProductCode(payload.code,current.products,editingCode);
 const name=ensureText(payload.name,'nombre del producto',120),dimensions=ensureText(payload.dimensions||'','medidas',80,false);
 const colors=(payload.colors||[]).filter(x=>x&& (x.color||Number(x.grams)>0)).slice(0,3);
 if(!colors.length||colors.length>3)throw error('Ingresa entre 1 y 3 colores.');
 const allowed=colorChoices(current);const used=new Set();
 const clean=colors.map((c,i)=>{const color=safeChoice(c.color,allowed,`Color ${i+1}`);if(used.has(color))throw error('No repitas un color. Suma los gramos en una sola línea.');used.add(color);return {color,grams:requireNumber(c.grams,`gramos del color ${i+1}`,{max:100000})}});
 const imageUrl=String(payload.imageUrl||'').trim();
 const imagePublicId=String(payload.imagePublicId||'').trim();
 if(imageUrl && !/^https:\/\//i.test(imageUrl))throw error('La imagen del producto no es válida.');
 return {code:editingCode||code,name,dimensions,colors:clean,hours:optionalNumber(payload.hours,'horas',10000),magnets:optionalNumber(payload.magnets,'imanes',10000),extras:optionalNumber(payload.extras,'otros costos',1e8),price:requireNumber(payload.price,'precio', {max:1e8}),imageUrl,imagePublicId};
}
function validateOrder(payload,current){
 const code=safeChoice(payload.code,current.products.map(p=>p.code),'Producto'),product=current.products.find(x=>x.code===code);
 if(product.active===false)throw error('Esta variante está inactiva. Elige otra receta.',409);
 const quantity=requireNumber(payload.quantity,'cantidad',{max:10000});if(!Number.isInteger(quantity))throw error('Cantidad debe ser un entero.');
 const supplied=Array.isArray(payload.colors)?payload.colors:[];const allowed=colorChoices(current);
 const colors=product.colors.filter(c=>c.grams>0).map((c,i)=>{const actual=safeChoice(supplied[i]||c.color,allowed,`Color ${i+1}`);if(product.variantMode==='FIJA'&&actual!==c.color)throw error(`La variante ${product.variantLabel} tiene colores fijos.`);return actual;});
 if(new Set(colors).size!==colors.length)throw error('Selecciona colores diferentes o configura los gramos juntos en el Catálogo.');
 return {date:fmtDate(payload.date),client:ensureText(payload.client,'cliente',120),code,
 phone:ensureText(payload.phone||'','teléfono',32,false),delivery:payload.delivery?fmtDate(payload.delivery):'',
 detail:ensureText(payload.detail||'','detalle',250,false),quantity,
 price:requireNumber(payload.price||product.price,'precio unitario',{max:1e8}),
 boleta:safeChoice(payload.boleta||'No',['Sí','No'],'Boleta'),
 payment:safeChoice(payload.payment||'Pendiente',PAYMENT,'Pago'),
 status:safeChoice(payload.status||'Por hacer',STATUS,'Estado'),colors};
}
function validatePurchase(payload,current){
 const category=safeChoice(payload.category||'Filamento',BUY_CATEGORIES,'Categoría');
 const color=category==='Filamento'?ensureText(payload.color,'color',75):'';
 const quarters=optionalNumber(payload.quotas,'cuotas',120);if(!Number.isInteger(quarters))throw error('N° de cuotas debe ser entero.');
 const rolls=requireNumber(payload.rolls,'cantidad',{max:10000});
 const gramsPerRoll=category==='Filamento'?requireNumber(payload.gramsPerRoll,'gramos por rollo',{max:100000}):0;
 return {date:fmtDate(payload.date),supplier:ensureText(payload.supplier,'proveedor',100),
 description:ensureText(payload.description||(category==='Filamento'?`Filamento ${color}`:category),'descripción',160),
 category,color,received:Boolean(payload.received),rolls,gramsPerRoll,total:requireNumber(payload.total,'total pagado',{max:1e9}),
 boleta:safeChoice(payload.boleta||'No',['Sí','No'],'Boleta'),quotas:quarters,
 firstQuota:quarters?fmtDate(payload.firstQuota):'',surcharge:optionalNumber(payload.surcharge,'recargo',1e8)};
}
function validateWaste(p,current){return {date:fmtDate(p.date),color:safeChoice(p.color,colorChoices(current),'Color'),reason:safeChoice(p.reason||'Prueba',REASONS,'Motivo'),grams:requireNumber(p.grams,'gramos',{max:100000}),notes:ensureText(p.notes||'','observación',200,false)}}
async function createItem(kind,data,session){const current=await snapshot(session);let entry,row,writes;
 if(kind==='products'){
  entry=validateProduct(data,current);row=findEmptyRow(current.products);
  const inputs={B:entry.code,C:entry.name,D:entry.dimensions,L:entry.hours,M:entry.magnets,N:entry.extras,S:entry.price};
  [['E','F'],['G','H'],['I','J']].forEach(([col,g],i)=>{inputs[col]=entry.colors[i]?.color||'';inputs[g]=entry.colors[i]?.grams||''});
  writes=cellWrites('Catálogo',row,inputs);
 }else if(kind==='orders'){
  entry=validateOrder(data,current);row=findEmptyRow(current.sales);
  const inputs={D:entry.date,E:entry.client,F:entry.code,H:entry.detail,I:entry.quantity,J:entry.price,L:entry.boleta,T:entry.payment,U:entry.status,V:entry.colors[0]||'',X:entry.colors[1]||'',Z:entry.colors[2]||''};
  writes=cellWrites('Ventas',row,inputs);
 }else if(kind==='purchases'){
  entry=validatePurchase(data,current);row=findEmptyRow(current.purchases);
  const inputs={C:entry.date,D:entry.supplier,E:entry.description,F:entry.category,G:entry.color,H:entry.received?'Sí':'No',I:entry.rolls,J:entry.gramsPerRoll||'',L:entry.total,O:entry.boleta,R:entry.quotas||'',S:entry.firstQuota,T:entry.surcharge,W:0};
  writes=cellWrites('Compras',row,inputs);
 }else if(kind==='waste'){
  entry=validateWaste(data,current);row=findEmptyRow(current.wasteLogs,7,206);
  writes=cellWrites('Filamento',row,{B:entry.date,C:entry.color,D:entry.reason,E:entry.grams,F:entry.notes});
 }else throw error('Sección desconocida.',404);
 if(DEMO){const result=getStore(session).create(kind,entry);
   if(kind==='orders'){
    try{const q=quote(current,{code:entry.code,quantity:entry.quantity,price:entry.price,boleta:entry.boleta,colors:entry.colors,hoursPerDay:10});
      getStore(session).frozenCosts.push(freezeCost({saleRow:result.row,date:entry.date,code:entry.code,cost:q.cost,profit:q.profit,vat:q.vat,gross:q.gross,colors:entry.colors}));}catch{}
    if(entry.phone||entry.delivery)await recordExtra('order',{phone:entry.phone,delivery:entry.delivery},{id:String(result.row),date:todayChile()},session);
    if(Array.isArray(data.packaging)&&data.packaging.length)await assignPackagingToOrder(result.row,{lines:data.packaging},session);
   }
   return result;
 }
 if(kind==='orders'&&(entry.phone||entry.delivery)&&!current.features.extraStorage)throw error('Primero activa Datos adicionales en Configuración para guardar contacto y entrega.',409);
 await writeCells(writes);realSnapshotCache=null;
 const warnings=[];
 if(kind==='orders'){
  try{const q=quote(current,{code:entry.code,quantity:entry.quantity,price:entry.price,boleta:entry.boleta,colors:entry.colors,hoursPerDay:10});
   await saveFrozenCost(freezeCost({saleRow:row,date:entry.date,code:entry.code,cost:q.cost,profit:q.profit,vat:q.vat,gross:q.gross,colors:entry.colors}));
  }catch(e){warnings.push('Pedido guardado, pero el costo histórico no pudo fijarse: '+e.message);}
  if(Array.isArray(data.packaging)&&data.packaging.length){
   try{await assignPackagingToOrder(row,{lines:data.packaging},session)}
   catch(e){warnings.push('Pedido guardado, pero el empaque quedó pendiente de asignar: '+e.message)}
  }
 }
 if(kind==='products')await upsertProductMedia(entry.code,{imageUrl:entry.imageUrl,imagePublicId:entry.imagePublicId});
 if(kind==='orders'&&(entry.phone||entry.delivery))await recordExtra('order',{phone:entry.phone,delivery:entry.delivery},{id:String(row),date:todayChile()},session);
 return {row,warnings};
}
async function patchItem(kind,row,data,session){const current=await snapshot(session);if(!Number.isInteger(row)||row<6||row>205)throw error('Fila fuera de rango.');let patch,writes,productCode='';
 if(kind==='products'){
  const target=current.products.find(x=>x.row===row);if(!target)throw error('Producto no encontrado.',404);
  productCode=target.code;
  patch=validateProduct({...data,code:target.code},current,{editingCode:target.code});
  const entries={C:patch.name,D:patch.dimensions,L:patch.hours,M:patch.magnets,N:patch.extras,S:patch.price};
  [['E','F'],['G','H'],['I','J']].forEach(([colorCol,gramCol],idx)=>{entries[colorCol]=patch.colors[idx]?.color||'';entries[gramCol]=patch.colors[idx]?.grams||''});
  writes=cellWrites('Catálogo',row,entries);
 }else if(kind==='orders'){
  const target=current.sales.find(x=>x.row===row);if(!target)throw error('Pedido no encontrado.',404);
  patch={};const e={};if(data.status!==undefined){patch.status=safeChoice(data.status,STATUS,'Estado');e.U=patch.status}
  if(data.payment!==undefined){patch.payment=safeChoice(data.payment,PAYMENT,'Pago');e.T=patch.payment}
  if(data.titheDone!==undefined){patch.titheDone=Boolean(data.titheDone);e.AF=patch.titheDone?'Sí':'No'}
  if(!Object.keys(e).length)throw error('No hay cambios.');writes=cellWrites('Ventas',row,e);
 }else if(kind==='purchases'){
  const target=current.purchases.find(x=>x.row===row);if(!target)throw error('Compra no encontrada.',404);
  patch={};const e={};if(data.received!==undefined){patch.received=Boolean(data.received);e.H=patch.received?'Sí':'No'}
  if(data.paidQuotas!==undefined){const k=requireNumber(data.paidQuotas,'cuotas pagadas',{allowZero:true,max:120});if(!Number.isInteger(k)||k>target.quotas)throw error('Las cuotas pagadas no pueden superar las cuotas de la compra.');patch.paidQuotas=k;e.W=k}
  if(!Object.keys(e).length)throw error('No hay cambios.');writes=cellWrites('Compras',row,e);
 }else throw error('Sección desconocida.',404);
 if(DEMO)return getStore(session).patch(kind,row,patch);
 await writeCells(writes);
 if(kind==='products')await upsertProductMedia(productCode,{imageUrl:patch.imageUrl,imagePublicId:patch.imagePublicId});
 return {row};
}

function validateVariantRecipe(data,current,{code=null}={}){
 const baseCode=ensureText(data.baseCode,'producto base',42).toUpperCase();
 const base=current.products.find(x=>x.code.toUpperCase()===baseCode&&!x.isVariant);
 if(!base)throw error('Selecciona un producto base del catálogo.',404);
 const label=ensureText(data.label,'nombre de la variante',75);
 const mode=safeChoice(data.mode||'LIBRE',['LIBRE','FIJA'],'Tipo de variante');
 const active=data.active!==false;
 const sku=code||makeVariantSku(base.code,current.products);
 const entry=validateProduct({
  code:sku,name:base.name+' · '+label,dimensions:base.dimensions,colors:data.colors,
  price:data.price===undefined||data.price===''?base.price:data.price,
  hours:data.hours===undefined||data.hours===''?base.hours:data.hours,
  magnets:base.magnets,extras:base.extras,
  imageUrl:'',imagePublicId:''
 },current,{editingCode:code});
 return {baseCode:base.code,code:sku,label,mode,active,entry,base};
}
function makeVariantSku(baseCode,products){
 const existing=new Set(products.map(x=>x.code.toUpperCase()));
 for(let i=1;i<=999;i++){
  const suffix='-V'+String(i).padStart(2,'0');
  const sku=baseCode.toUpperCase().slice(0,42-suffix.length)+suffix;
  if(!existing.has(sku))return sku;
 }
 throw error('El producto alcanzó el máximo de variantes.',409);
}
function variantWrites(row,entry,creating=false){
 const fields={C:entry.name,D:entry.dimensions,L:entry.hours,M:entry.magnets,N:entry.extras,S:entry.price};
 if(creating)fields.B=entry.code;
 [['E','F'],['G','H'],['I','J']].forEach(([col,gram],i)=>{fields[col]=entry.colors[i]?.color||'';fields[gram]=entry.colors[i]?.grams||'';});
 return cellWrites('Catálogo',row,fields);
}
async function saveVariant(data,session,code=null){
 const state=await snapshot(session);
 let target=null, row;
 if(code){
  target=state.products.find(x=>x.code.toUpperCase()===String(code).toUpperCase()&&x.isVariant);
  if(!target)throw error('Variante no encontrada.',404);
  row=target.row;
  data={...data,baseCode:target.baseCode};
 }else{
  row=findEmptyRow(state.products);
 }
 const validated=validateVariantRecipe(data,state,{code:target?.code||null});
 if(!code && state.variants.some(v=>v.baseCode.toUpperCase()===validated.baseCode.toUpperCase()&&v.label.toLowerCase()===validated.label.toLowerCase()))
  throw error('Ya existe una variante con ese nombre para este producto.',409);
 if(DEMO){
  const store=getStore(session);
  if(target)store.patch('products',row,validated.entry);
  else row=store.create('products',validated.entry).row;
  const entry={row:0,baseCode:validated.baseCode,code:validated.code,label:validated.label,mode:validated.mode,active:validated.active};
  const i=store.variantRows.findIndex(x=>x.code.toUpperCase()===validated.code.toUpperCase());
  if(i>=0)store.variantRows[i]=entry;else store.variantRows.push(entry);
  return {row,code:validated.code,label:validated.label,mode:validated.mode};
 }
 // El Catálogo conserva la receta física y los cálculos originales; PiVe Variantes solo agrupa sus SKU.
 await writeCells(variantWrites(row,validated.entry,!target));
 await saveVariantRecord(validated);
 return {row,code:validated.code,label:validated.label,mode:validated.mode};
}


function wholeNumber(value,label,{allowZero=false,max=1000000}={}){
 const x=requireNumber(value,label,{allowZero,max});
 if(!Number.isInteger(x))throw error(label+' debe ser una cantidad entera de unidades.');
 return x;
}
function packageSku(items){
 const codes=new Set(items.map(x=>x.code));
 for(let i=1;i<=999;i++){
  const code='EMP-'+String(i).padStart(3,'0');
  if(!codes.has(code))return code;
 }
 throw error('Llegaste al máximo de tipos de empaque.',409);
}
async function persistPackage(record,session){
 if(DEMO){
  const store=getStore(session),list=store.packagingRows;
  const ix=list.findIndex(x=>x.id===record.id&&x.type===record.type);
  if(ix>=0){list[ix]={...record,row:list[ix].row};return list[ix];}
  const row=Math.max(1,...list.map(x=>x.row||1))+1;
  const saved={...record,row};list.push(saved);return saved;
 }
 return writePackagingRecord(record);
}
async function addPackagingItem(input,sess){
 const state=await snapshot(sess);
 const name=ensureText(input.name,'nombre de empaque',120);
 const minimum=wholeNumber(input.minimum??0,'stock mínimo',{allowZero:true});
 const initial=wholeNumber(input.initial??0,'stock inicial',{allowZero:true});
 const initialUnitCost=requireNumber(input.initialUnitCost??0,'costo unitario inicial',{allowZero:true,max:1000000});
 if(initial>0 && !(initialUnitCost>0))throw error('Si registras existencias iniciales, indica el costo unitario pagado.');
 if(state.packaging.items.some(x=>x.name.toLowerCase()===name.toLowerCase()))throw error('Ya existe un empaque con ese nombre.',409);
 const code=packageSku(state.packaging.items);
 const record=packagingRecord('ITEM',{id:code,code,date:todayChile(),quantity:initial,unitCost:initialUnitCost,
  data:{name,minimum},status:'Activo'});
 await persistPackage(record,sess);
 return {code,name,initial,minimum};
}
async function buyPackaging(input,sess){
 const state=await snapshot(sess);
 const code=safeChoice(input.code,state.packaging.items.filter(x=>x.active).map(x=>x.code),'Empaque');
 const quantity=wholeNumber(input.quantity,'cantidad comprada');
 const total=requireNumber(input.total,'total pagado',{max:100000000});
 const received=input.received!==false;
 const date=input.date||todayChile();fmtDate(date);
 const supplier=ensureText(input.supplier,'proveedor',100);
 const note=ensureText(input.note||'','detalle',160,false);
 const record=packagingRecord('PURCHASE',{code,date,quantity,unitCost:total/quantity,
  data:{supplier,note},status:received?'Recibido':'Por recibir'});
 await persistPackage(record,sess);
 return {code,quantity,total,received};
}
async function setPackagingPurchaseReceived(id,sess){
 const state=await snapshot(sess);
 const x=state.packaging.purchases.find(p=>p.id===id);
 if(!x)throw error('Compra de empaque no encontrada.',404);
 if(x.received)return {received:true,alreadyReceived:true};
 const raw=DEMO?getStore(sess).packagingRows.find(r=>r.id===id):(await readPackaging()).records.find(r=>r.id===id);
 if(!raw)throw error('Compra de empaque no encontrada.',404);
 await persistPackage({...raw,status:'Recibido'},sess);
 return {id,received:true};
}
async function assignPackagingToOrder(row,input,sess){
 const state=await snapshot(sess);
 const sale=state.sales.find(s=>s.row===row);
 if(!sale)throw error('Pedido no encontrado.',404);
 const requested=Array.isArray(input.lines)?input.lines:[];
 if(requested.length>3)throw error('Máximo tres tipos de empaque por pedido.');
 const existing=sale.packaging||[];
 const old=new Map(existing.map(x=>[x.code,Number(x.quantity)||0]));
 const codes=new Set(),lines=[];
 for(const l of requested){
  if(!l.code||!Number(l.quantity))continue;
  const code=safeChoice(l.code,state.packaging.items.filter(x=>x.active).map(x=>x.code),'Empaque');
  if(codes.has(code))throw error('No repitas un empaque. Suma las unidades en una línea.');
  codes.add(code);
  const quantity=wholeNumber(l.quantity,'cantidad por pedido');
  const item=state.packaging.items.find(x=>x.code===code);
  if(sale.status==='Cancelado')throw error('No asignes empaques a un pedido cancelado.',409);
  if(quantity>item.available+(old.get(code)||0))
    throw error('No alcanza '+item.name+'. Disponibles: '+Math.max(0,item.available+(old.get(code)||0))+' unidades.',409);
  if(!(item.unitCost>0))throw error('El empaque '+item.name+' no tiene costo unitario válido.');
  lines.push({code,name:item.name,quantity,unitCost:item.unitCost});
 }
 const record=packagingRecord('ORDER',{id:'PED-'+row,code:'',date:todayChile(),data:{lines},status:'Activo'});
 await persistPackage(record,sess);
 return {row,lines,cost:lines.reduce((a,x)=>a+x.quantity*x.unitCost,0)};
}

async function changeSettings(data,session){const current=await snapshot(session);const writes=[],payload={};
 const put=(row,col,value,key)=>{writes.push({range:`'Estado de Resultado'!${col}${row}`,values:[[value]]});payload[key]=value};
 if(data.percent!==undefined){const x=requireNumber(data.percent,'porcentaje de ahorro',{allowZero:true,max:1});put(26,'C',x,'percent')}
 if(data.machine!==undefined){put(27,'C',ensureText(data.machine,'máquina',100,false),'machine')}
 if(data.price!==undefined){put(28,'C',requireNumber(data.price,'precio de máquina',{allowZero:true,max:1e9}),'price')}
 if(data.initialSaved!==undefined){put(29,'C',requireNumber(data.initialSaved,'ahorro inicial',{allowZero:true,max:1e9}),'initialSaved')}
 if(data.estimatedMonthlySales!==undefined){put(33,'C',requireNumber(data.estimatedMonthlySales,'proyección mensual',{allowZero:true,max:1e9}),'estimatedMonthlySales')}
 if(data.monthIndex!==undefined){const i=Number(data.monthIndex);if(!Number.isInteger(i)||i<0||i>11)throw error('Mes inválido.');const col=String.fromCharCode(67+i);
  if(data.saved!==undefined){const saved=requireNumber(data.saved,'ahorro real',{allowZero:true,max:1e9});writes.push({range:`'Estado de Resultado'!${col}15`,values:[[saved]]});payload.saved=saved;payload.monthIndex=i}
  if(data.expenses!==undefined){const expenses=requireNumber(data.expenses,'gastos',{allowZero:true,max:1e9});writes.push({range:`'Estado de Resultado'!${col}9`,values:[[expenses]]});payload.expenses=expenses;payload.monthIndex=i}
 }
 if(!writes.length)throw error('No hay cambios.');
 if(DEMO)return getStore(session).settings(payload);
 await writeCells(writes);return {ok:true};
}
async function addExtraAction(data,sess){
 const state=await snapshot(sess);
 if(!state.features?.extraStorage)throw error('Activa Datos adicionales desde Configuración.',409);
 const type=safeChoice(data.type,['payment','saving','expense','order','threshold'],'Tipo de movimiento');
 const date=data.date?(()=>{fmtDate(data.date);return data.date})():todayChile();
 let record,meta={},amount=0,unique;
 if(type==='payment'){
  const row=Number(data.orderRow),order=state.sales.find(o=>o.row===row);
  if(!order||order.status==='Cancelado')throw error('Pedido no disponible para cobro.',404);
  if(order.balance===null)throw error('Este pedido ya tenía un abono sin monto registrado; primero concilia el pago anterior.',409);
  amount=requireNumber(data.amount,'monto pagado',{max:1e9});if(amount>order.balance+.01)throw error('El pago excede el saldo pendiente.',400);
  meta={orderRow:row,note:ensureText(data.note||'','observación',160,false)};
  record=await recordExtra(type,meta,{date,amount},sess);
  const remaining=Math.max(0,order.balance-amount);const payment=remaining<.01?'Pagado':'Abono';
  if(DEMO){getStore(sess).patch('orders',row,{payment});}
  else await writeCells(cellWrites('Ventas',row,{T:payment}));
  return record;
 }
 if(type==='saving'){
  const kind=safeChoice(data.kind,['Depósito','Retiro'],'Tipo de ahorro');
  amount=requireNumber(data.amount,'monto de ahorro',{max:1e9});
  if(kind==='Retiro'&&amount>(state.goal.actualSaved||0)+.01)throw error('No puedes retirar más de lo realmente ahorrado.',400);
  amount=kind==='Retiro'?-amount:amount;
  meta={kind,note:ensureText(data.note||'','nota',200,false)};
  record=await recordExtra(type,meta,{date,amount},sess);
  return record;
 }
 if(type==='expense'){
  amount=requireNumber(data.amount,'gasto',{max:1e9});meta={note:ensureText(data.note,'descripción',200)};
  return await recordExtra(type,meta,{date,amount},sess);
 }
 if(type==='order'){
  const row=Number(data.orderRow);if(!state.sales.some(o=>o.row===row))throw error('Pedido no encontrado.',404);
  meta={phone:ensureText(data.phone||'','teléfono',32,false),delivery:data.delivery?fmtDate(data.delivery):''};
  return await recordExtra(type,meta,{id:String(row),date},sess);
 }
 if(type==='threshold'){
  const color=safeChoice(data.color,state.inventory.map(x=>x.color),'Color');
  const grams=requireNumber(data.grams,'stock mínimo',{allowZero:true,max:1e6});
  return await recordExtra(type,{grams},{id:color,date},sess);
 }
}
async function api(req,res,pathname){
 const sess=access(req,res,pathname);
 if(pathname==='/api/session'&&req.method==='GET')return json(res,200,{authenticated:true,mode:DEMO?'demo':'real',csrf:csrf(sess)});
 if(pathname==='/api/3d/studio'&&req.method==='GET'){
  if(DEMO)return json(res,200,getStore(sess).modelStudio||{templates:[],jobs:[]});
  if(DATA_BACKEND!=='postgres')throw error('El estudio 3D requiere PostgreSQL/Supabase para guardar plantillas y archivos.',409);
  const {payload}=await readDatabase();return json(res,200,payload.modelStudio||{templates:[],jobs:[]});
 }
 if(pathname==='/api/3d/models/upload'&&req.method==='POST'){
  if(DEMO)throw error('La demostración no conserva archivos. Conecta PostgreSQL/Supabase para subir modelos.',409);
  if(DATA_BACKEND!=='postgres')throw error('El almacenamiento privado de modelos requiere PostgreSQL/Supabase.',409);
  return json(res,200,await store3dModel(await body(req)));
 }
 const studioAction=async(action,input)=>{
  if(DEMO)return applyDemoStudioAction(getStore(sess),action,input);
  if(DATA_BACKEND!=='postgres')throw error('El estudio 3D requiere PostgreSQL/Supabase.',409);
  const {changeDatabase}=await import('./postgres-storage.js');const {applyDatabaseAction}=await import('./postgres-state.js');
  const saved=await changeDatabase(data=>applyDatabaseAction(data,action,input));return saved.result;
 };
 if(pathname==='/api/3d/templates'&&req.method==='POST')return json(res,200,{ok:true,record:await studioAction('save-3d-template',await body(req))});
 if(pathname==='/api/3d/jobs'&&req.method==='POST')return json(res,200,{ok:true,record:await studioAction('create-3d-job',await body(req))});
 const studioJob=pathname.match(/^\/api\/3d\/jobs\/([a-f0-9-]+)\/status$/i);
 if(studioJob&&req.method==='PATCH')return json(res,200,{ok:true,record:await studioAction('update-3d-job-status',{...(await body(req)),id:studioJob[1]})});
 if(pathname.startsWith('/api/custom/')){
  if(DEMO||DATA_BACKEND!=='postgres')throw error('Los pedidos personalizados requieren PostgreSQL/Supabase.',409);
  const custom=await import('./custom-orders.js'),{changeDatabase}=await import('./postgres-storage.js');
  if(pathname==='/api/custom/requests'&&req.method==='GET'){const {payload}=await readDatabase();return json(res,200,custom.listCustom(payload))}
  if(pathname==='/api/custom/settings'&&req.method==='PUT'){const input=await body(req,20_000);const saved=await changeDatabase(d=>custom.saveCustomSettings(d,input));return json(res,200,{ok:true,settings:saved.result})}
  const decision=pathname.match(/^\/api\/custom\/requests\/([a-f0-9-]+)\/decision$/i);
  if(decision&&req.method==='POST'){const input=await body(req,20_000);const saved=await changeDatabase(d=>custom.decideCustomRequest(d,{...input,id:decision[1]}));return json(res,200,{ok:true,...saved.result})}
  const act=pathname.match(/^\/api\/custom\/requests\/([a-f0-9-]+)\/(start|retry)$/i);
  if(act&&req.method==='POST'){const input=await body(req,20_000);const saved=await changeDatabase(d=>(act[2]==='start'?custom.requestPrintStart:custom.retryPrint)(d,{...input,id:act[1]}));return json(res,200,{ok:true,...saved.result})}
  throw error('Ruta no encontrada.',404);
 }
 if(!DEMO&&DATA_BACKEND==='postgres')return postgresApi(req,res,pathname,{json,body});
 if(!DEMO&&pathname==='/api/storage/migrate'&&req.method==='POST'){
  if(!await databaseIsConfigured())throw error('Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Render.',503);
  const origin=await snapshot(sess);
  const initial=createImportedState(origin);
  // Guardar un archivo lógico completo una sola vez. Nunca reemplazar si ya hay datos.
  const migrated=await saveInitialSnapshot(initial);
  return json(res,200,{ok:true,...migrated,source:migrationSummary(origin),note:'No cambia DATA_BACKEND ni desconecta Google Sheets.'});
 }
 if(!DEMO&&pathname==='/api/storage/audit'&&req.method==='GET'){
  const origin=await snapshot(sess),target=projectDatabaseState((await readDatabase()).payload);
  return json(res,200,{ok:true,...compareMigration(origin,target)});
 }
 if(pathname==='/api/state'&&req.method==='GET'){
  if(new URL(req.url,'http://localhost').searchParams.get('fresh')==='1')realSnapshotCache=null;
  return json(res,200,await snapshot(sess));
 }
 if(pathname==='/api/items'&&req.method==='POST'){
  const p=await body(req);if(!['products','orders','purchases','waste'].includes(p.kind))throw error('Sección inválida.');return json(res,200,{ok:true,record:await lock(()=>createItem(p.kind,p.data||{},sess))});
 }
 const patch=pathname.match(/^\/api\/items\/(products|orders|purchases)\/(\d+)$/);if(patch&&req.method==='PATCH'){const parsed=await body(req);return json(res,200,{ok:true,record:await lock(()=>patchItem(patch[1],Number(patch[2]),parsed,sess))});}

 const categoryRoute=pathname.match(/^\/api\/categories\/products\/([A-Za-z0-9_-]{2,42})$/);
 if(categoryRoute&&req.method==='PATCH'){
  const payload=await body(req);
  return json(res,200,{ok:true,category:await lock(()=>updateProductCategory(categoryRoute[1],payload.category,sess))});
 }

 if(pathname==='/api/variants'&&req.method==='POST'){
  const payload=await body(req);
  return json(res,200,{ok:true,variant:await lock(()=>saveVariant(payload,sess))});
 }
 const variantPath=pathname.match(/^\/api\/variants\/([A-Za-z0-9_-]{2,42})$/);
 if(variantPath&&req.method==='PATCH'){
  const payload=await body(req);
  return json(res,200,{ok:true,variant:await lock(()=>saveVariant(payload,sess,variantPath[1]))});
 }


 if(pathname==='/api/packaging/items'&&req.method==='POST'){
  const payload=await body(req);
  return json(res,200,{ok:true,item:await lock(()=>addPackagingItem(payload,sess))});
 }
 if(pathname==='/api/packaging/purchases'&&req.method==='POST'){
  const payload=await body(req);
  return json(res,200,{ok:true,purchase:await lock(()=>buyPackaging(payload,sess))});
 }
 const receivedMatch=pathname.match(/^\/api\/packaging\/purchases\/([A-Za-z0-9-]+)\/receive$/);
 if(receivedMatch&&req.method==='PATCH'){
  return json(res,200,{ok:true,purchase:await lock(()=>setPackagingPurchaseReceived(receivedMatch[1],sess))});
 }
 const packOrder=pathname.match(/^\/api\/packaging\/orders\/(\d+)$/);
 if(packOrder&&req.method==='PATCH'){
  const payload=await body(req);
  return json(res,200,{ok:true,assignment:await lock(()=>assignPackagingToOrder(Number(packOrder[1]),payload,sess))});
 }

 if(pathname==='/api/settings'&&req.method==='PATCH'){
  const payload=await body(req);
  if(payload.saved!==undefined){const st=await snapshot(sess);if(st.features?.extraStorage)throw error('Usa la sección Ahorro para registrar depósitos o retiros: evita duplicar movimientos.',409)}
  return json(res,200,{ok:true,record:await lock(()=>changeSettings(payload,sess))});
 }
 if(pathname==='/api/quote'&&req.method==='POST'){
  const payload=await body(req),q=quote(await snapshot(sess),payload);
  return json(res,200,{...q,pricing:priceGuidance(q,{targetMargin:payload.targetMargin??.35})});
 }
 if(pathname==='/api/upload-image'&&req.method==='POST'){
  const payload=await body(req);
  const code=ensureText(payload.productCode,'código del producto',42);
  return json(res,200,{ok:true,image:await lock(()=>uploadProductImage({dataUrl:payload.dataUrl,productCode:code}))});
 }
 if(pathname==='/api/extras/setup'&&req.method==='POST'){
  if(DEMO)return json(res,200,{ok:true,enabled:true,alreadyEnabled:true});
  return json(res,200,{ok:true,...await lock(async()=>setupExtras((await snapshot(sess)).months))});
 }
 if(pathname==='/api/extras/entry'&&req.method==='POST'){
  const data=await body(req);return json(res,200,{ok:true,record:await lock(()=>addExtraAction(data,sess))});
 }
 throw error('Página no encontrada.',404);
}
function mime(ext){return ({'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json; charset=utf-8','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'})[ext]||'application/octet-stream'}
async function staticFile(req,res,pathname){const requested=pathname==='/'?'/index.html':pathname;const full=resolve(PUBLIC,requested.replace(/^\//,''));if(!full.startsWith(PUBLIC+'/')&&full!==PUBLIC)throw error('Ruta inválida.',403);let buf;try{buf=await readFile(full)}catch{throw error('Recurso no encontrado.',404)}res.writeHead(200,{'Content-Type':mime(extname(full)),'Cache-Control':/\.(?:html|js|css|webmanifest)$/.test(requested)||requested==='/sw.js'?'no-cache, must-revalidate':'public, max-age=3600'});res.end(req.method==='HEAD'?'':buf)}
const publicHits=new Map();
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
 const pathname=new URL(req.url,'http://localhost').pathname;
 try{
  if(pathname==='/api/health')return json(res,200,{ok:true,mode:DEMO?'demo':'real',backend:DEMO?'demo':DATA_BACKEND});
  // Único endpoint público de datos. Solo campos previamente autorizados del catálogo.
  // No pasar por /api/state: contiene clientes, pagos, costos y parámetros privados.
  if(pathname==='/api/public/catalog'){
   if(req.method!=='GET')throw error('Método no permitido.',405);
   if(DEMO||DATA_BACKEND!=='postgres')return json(res,200,{brand:'ImpresionArt3D',phone:'',items:[],total:0});
   const {payload}=await readDatabase();
   return json(res,200,publicCatalog(payload));
  }
  // Pedidos personalizados desde el catálogo público: sin sesión, con límite por IP y validación completa en el servidor.
  if(pathname==='/api/public/custom/quote'||pathname==='/api/public/custom/request'){
   if(req.method!=='POST')throw error('Método no permitido.',405);
   verifyOrigin(req);
   if(DEMO||DATA_BACKEND!=='postgres')throw error('Los pedidos personalizados todavía no están habilitados.',503);
   const isRequest=pathname.endsWith('/request'),ip=clientIp(req),now=Date.now(),key=(isRequest?'r:':'q:')+ip;
   const hits=(publicHits.get(key)||[]).filter(t=>t>now-(isRequest?3600000:600000));
   if(hits.length>=(isRequest?6:60))throw error('Demasiados intentos. Prueba más tarde.',429);
   hits.push(now);publicHits.set(key,hits);if(publicHits.size>5000)publicHits.delete(publicHits.keys().next().value);
   const input=await body(req,20_000);
   const {customQuote,createCustomRequest}=await import('./custom-orders.js');
   if(!isRequest){const {payload}=await readDatabase();return json(res,200,customQuote(payload,input))}
   const {changeDatabase}=await import('./postgres-storage.js');
   const saved=await changeDatabase(data=>createCustomRequest(data,input));
   return json(res,200,{ok:true,...saved.result});
  }
  // Agente del taller (Raspberry/PC): solo conexiones salientes hacia aquí, autenticadas con AGENT_TOKEN.
  if(pathname.startsWith('/api/agent/')){
   const token=String(process.env.AGENT_TOKEN||'');
   if(token.length<24||DEMO||DATA_BACKEND!=='postgres')throw error('El agente del taller no está habilitado.',503);
   const given=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
   if(!secureCompare(given,token))throw error('Token del agente inválido.',401);
   const custom=await import('./custom-orders.js'),{changeDatabase}=await import('./postgres-storage.js');
   if(pathname==='/api/agent/commands'&&req.method==='GET'){const {payload}=await readDatabase();return json(res,200,custom.printCommands(payload))}
   if(pathname==='/api/agent/claim'&&req.method==='POST'){
    const saved=await changeDatabase(d=>custom.claimNextPrintJob(d));const job=saved.result?.job;
    if(!job)return json(res,200,{job:null});
    try{
     const {payload}=await readDatabase(),request=payload.customOrders.requests.find(r=>r.id===job.id);
     const {requestThreeMF}=await import('./custom-3mf.js'),built=requestThreeMF(payload,request);
     return json(res,200,{job:{...job,fileName:`${job.reference}.3mf`,threeMfBase64:Buffer.from(built.bytes).toString('base64')}});
    }catch(e){await changeDatabase(d=>custom.reportPrint(d,{id:job.id,state:'failed',message:e.message}));throw e}
   }
   const report=pathname.match(/^\/api\/agent\/jobs\/([a-f0-9-]+)\/report$/i);
   if(report&&req.method==='POST'){const input=await body(req,20_000);const saved=await changeDatabase(d=>custom.reportPrint(d,{...input,id:report[1]}));return json(res,200,{ok:true,...saved.result})}
   throw error('Ruta no encontrada.',404);
  }
  if(pathname==='/api/login'&&req.method==='POST'){
   verifyOrigin(req);if(DEMO){const s=newSession(res);return json(res,200,{ok:true,csrf:csrf(s),mode:'demo'})}
   if(!SECRET||!PASSWORD)throw error('La aplicación todavía no está configurada.',503);
   const ip=clientIp(req);const now=Date.now(),a=(attempts.get(ip)||[]).filter(t=>t>now-600000);pruneAttempts(now);if(a.length>=8)throw error('Demasiados intentos. Prueba más tarde.',429);
   const p=await body(req);if(!secureCompare(p.username,USER)||!secureCompare(p.password,PASSWORD)){a.push(now);attempts.set(ip,a);throw error('Usuario o contraseña incorrectos.',401)}
   attempts.delete(ip);const s=newSession(res);return json(res,200,{ok:true,csrf:csrf(s),mode:'real'});
  }
  if(pathname==='/api/logout'&&req.method==='POST'){res.setHeader('Set-Cookie',`pive_s=; ${SAMESITE}; Max-Age=0${process.env.NODE_ENV==='production'?'; Secure':''}`);return json(res,200,{ok:true})}
  if(pathname.startsWith('/api/'))return await api(req,res,pathname);
  if(req.method!=='GET'&&req.method!=='HEAD')throw error('Método no permitido.',405);
  return await staticFile(req,res,pathname);
 }catch(e){const status=Number.isInteger(e.status)?e.status:500;console.error('PiVe:',status,e.message);return json(res,status,{error:status===500?'Error interno del servidor.':e.message})}
});
server.listen(PORT,'0.0.0.0',()=>console.log(`PiVe en http://localhost:${PORT} (${DEMO?'DEMO':'REAL'})`));
export {server};
