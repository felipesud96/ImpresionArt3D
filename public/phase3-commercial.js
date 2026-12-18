// Reglas de crecimiento comercial. Este módulo no contiene credenciales ni lógica de red.
import {publicFonts} from './name-fonts.js';
// El catálogo de acceso público se construye desde una lista de SKU autorizados por el dueño.
const number=x=>Number.isFinite(Number(x))?Number(x):0;
const round=x=>Math.round((number(x)+Number.EPSILON)*100)/100;
const validDay=s=>{const v=String(s||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const date=new Date(v+'T12:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===v;};
export const contactKey=name=>String(name||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-CL');
export const saleChannelOptions=Object.freeze(['Sin registrar','Instagram','WhatsApp','Recomendación','Feria','Venta presencial','Otro']);
export const printerStatusOptions=Object.freeze(['Disponible','Ocupada','En mantenimiento','Inactiva']);
const fail=message=>{throw Object.assign(new Error(message),{status:400})};
const clean=(v,max)=>String(v||'').trim().slice(0,max);
const phone=v=>{const raw=String(v||'').replace(/[^\d]/g,'');return raw.length>=9&&raw.length<=15?raw:''};
export function emptyCommercial(){return {contacts:{},publicCodes:[],publicPhone:'',printers:[]};}
export function commercialState(data={}){
 const x=data.commercial&&typeof data.commercial==='object'?data.commercial:{};
 return {contacts:x.contacts&&typeof x.contacts==='object'&&!Array.isArray(x.contacts)?x.contacts:{},
  publicCodes:Array.isArray(x.publicCodes)?x.publicCodes:[],
  publicPhone:phone(x.publicPhone),printers:Array.isArray(x.printers)?x.printers:[]};
}
export function saveContact(data,input={}){
 const name=clean(input.name,150),key=contactKey(name);
 if(!key)fail('Selecciona un cliente.');
 const matching=(data.state?.sales||[]).filter(x=>x.status!=='Cancelado'&&contactKey(x.client)===key);
 if(!matching.length)fail('Este cliente no tiene pedidos registrados.');
 const phones=[...new Set(matching.map(x=>phone(x.phone)).filter(Boolean))];
 if(phones.length>1)fail('Hay varios teléfonos con el mismo nombre. Identifica al cliente antes de usar una ficha común.');
 const c=commercialState(data),old=c.contacts[key]||{};
 const channel=String(input.channel||'Sin registrar');
 if(!saleChannelOptions.includes(channel))fail('Canal comercial inválido.');
 const followUpDate=String(input.followUpDate||'').trim();
 if(followUpDate&&!validDay(followUpDate))fail('Fecha de seguimiento inválida.');
 const note=clean(input.note,600);
 const record={name,channel,followUpDate,note,
  marketingConsent:input.marketingConsent===true,updatedAt:new Date().toISOString()};
 data.commercial={...c,contacts:{...c.contacts,[key]:record}};
 return record;
}
export function setPublicCatalogSettings(data,input={}){
 const c=commercialState(data);
 const raw=String(input.publicPhone||'').trim();
 if(raw&&!phone(raw))fail('El WhatsApp público debe incluir entre 9 y 15 dígitos.');
 data.commercial={...c,publicPhone:phone(raw)};
 return {publicPhone:data.commercial.publicPhone};
}
export function setPublishedProduct(data,input={}){
 const code=String(input.code||'');
 const p=(data.state?.products||[]).find(x=>x.code===code&&!x.isVariant&&!x.archivedAt&&x.active!==false);
 if(!p)fail('Solo puedes publicar un producto principal activo.');
 if(typeof input.published!=='boolean')fail('Indica si publicas u ocultas el producto.');
 const c=commercialState(data);
 const set=new Set(c.publicCodes);
 if(input.published)set.add(code);else set.delete(code);
 data.commercial={...c,publicCodes:[...set]};
 return {code,published:set.has(code)};
}
// Solo lo necesario para dibujar el nombre en el navegador del cliente (la silueta del adorno no es dato sensible).
function customConfig(p){
 const c=p?.nameRelief;if(!c?.enabled||!Array.isArray(c.silhouette))return null;
 return {fieldLabel:clean(c.fieldLabel||'Nombre',70),params:c.params,silhouette:c.silhouette,fonts:publicFonts(c.fonts)};
}
export function publicCatalog(data={},opts={}){
 const c=commercialState(data);
 const products=(data.state?.products||[]).filter(x=>x.active!==false&&!x.archivedAt);
 const published=new Set(c.publicCodes);
 const bases=products.filter(x=>!x.isVariant&&published.has(x.code));
 const price=p=>round(p.price);
 const imageUrl=p=>{const raw=String(p?.imageUrl||'');try{
   const url=new URL(raw);
   return url.protocol==='https:'&&!url.username&&!url.password?raw:'';
  }catch{return ''}};
 const publishedItems=bases.map(p=>{
  const related=products.filter(x=>x.code===p.code||(x.isVariant&&x.baseCode===p.code));
  const vars=related.map(v=>({
   code:String(v.code),label:clean(v.variantLabel||'Principal',80),price:price(v),
   imageUrl:imageUrl(v),colors:[...new Set((v.allowedColors||v.colors||[]).map(x=>typeof x==='string'?x:x.color).filter(Boolean))].map(x=>clean(x,50)),
   sizeCm:Number.isFinite(Number(v.sizeCm))&&Number(v.sizeCm)>0?Number(v.sizeCm):null
  }));
  return {code:p.code,name:clean(p.name,150),category:clean(p.category||'Sin categoría',50),
   description:clean(p.dimensions,120),imageUrl:imageUrl(p),price:Math.min(...vars.map(v=>v.price).filter(v=>v>0)),
   variants:vars,custom:customConfig(p),hasOptions:!!p.optionalSupply?.code,
   optionLabel:p.optionalSupply?.code?clean(p.optionalSupply.label,70):''
  };
 }).filter(p=>p.price>0).sort((a,b)=>a.name.localeCompare(b.name,'es'));
 // Solo datos autorizados. Nunca propagar objetos originales del estado, costos o clientes.
 return {brand:'ImpresionArt3D',phone:c.publicPhone,items:publishedItems,
  total:publishedItems.length,updatedAt:opts.updatedAt||null};
}
export function customerGrowth(state={},commercial={}){
 const contacts=commercial.contacts||{};
 const clients=(state.insights?.customers||[]).map(c=>{
  const meta=contacts[contactKey(c.name)]||{};
  return {...c,channel:meta.channel||'Sin registrar',followUpDate:meta.followUpDate||'',
   marketingConsent:meta.marketingConsent===true};
 });
 const today=new Date().toISOString().slice(0,10);
 const followUps=clients.filter(x=>x.followUpDate&&x.followUpDate<=today)
  .sort((a,b)=>a.followUpDate.localeCompare(b.followUpDate)||b.sales-a.sales);
 const quotes=state.quoteDrafts||[];
 const counts={Borrador:0,Enviada:0,Aceptada:0,Rechazada:0};
 for(const q of quotes)if(Object.prototype.hasOwnProperty.call(counts,q.status))counts[q.status]++;
 const decided=counts.Aceptada+counts.Rechazada;
 const channels=new Map();
 for(const c of clients){const k=c.channel||'Sin registrar';
  if(!channels.has(k))channels.set(k,{channel:k,clients:0,sales:0});
  const row=channels.get(k);row.clients++;row.sales=round(row.sales+number(c.sales));
 }
 return {clients,followUps,quotes:{...counts,conversion:decided?round(counts.Aceptada/decided*100):null,
  decided,total:quotes.length},channels:[...channels.values()].sort((a,b)=>b.sales-a.sales)};
}
export function upsertPrinter(data,input={}){
 const c=commercialState(data);
 const id=String(input.id||'').trim();
 const name=clean(input.name,70),model=clean(input.model,90),status=String(input.status||'Disponible');
 if(!name||!model)fail('Indica nombre y modelo de la impresora.');
 if(!printerStatusOptions.includes(status))fail('Estado de impresora inválido.');
 const hours=Number(input.hours||0);
 if(!Number.isFinite(hours)||hours<0||hours>1e7)fail('Horas acumuladas inválidas.');
 const note=clean(input.note,300);
 const original=id?c.printers.find(x=>x.id===id):null;
 if(id&&!original)fail('La impresora que quieres editar no existe.');
 if(!id&&c.printers.length>=20)fail('Máximo 20 impresoras registradas.');
 const normalized=name.toLocaleLowerCase('es-CL');
 if(c.printers.some(x=>x.id!==id&&x.name.toLocaleLowerCase('es-CL')===normalized))
  fail('Ya existe una impresora con ese nombre.');
 const record={id:original?.id||'printer-'+crypto.randomUUID(),name,model,status,hours,note,
  updatedAt:new Date().toISOString()};
 data.commercial={...c,printers:id?c.printers.map(x=>x.id===id?record:x):[...c.printers,record]};
 return record;
}
