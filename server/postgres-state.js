// Motor de estado independiente de Google Sheets. El estado completo se persiste en PostgreSQL.
// Mantiene los números de fila antiguos como IDs de compatibilidad con la interfaz.
import {recordChange} from './change-log.js';
import {randomUUID} from 'node:crypto';
import {monthKeyOf} from './months.js';
import {installmentPlan} from '../public/installments.js';
import {normalizeNameRelief} from '../public/name-relief-params.js';
import {saveCostSimulation,deleteCostSimulation,listCostSimulations} from '../public/cost-calculator.js';
import {commercialState,saveContact,setPublicCatalogSettings,setPublishedProduct,upsertPrinter} from '../public/phase3-commercial.js';
import {recordRecipeVersions,orderRecipeSnapshots} from '../public/phase2-operations.js';
import {recordProductionObservation,confirmProductionAccordingToPlan,productionSummaryFor} from './phase2-records.js';
import {updateOperations,deleteOperation,validOperations} from '../public/cfo-analytics.js';
import {saveQuoteDraftList,setQuoteDraftStatus,removeQuoteDraft} from '../public/quote-drafts.js';
import {quote} from './quote.js';
import {priceGuidance,businessInsights} from './insights.js';
import {calculateElectricityCost,activeElectricityTariff} from './cost-engine.js';
import {recipeCost,costWithoutRecipeMaterials} from '../public/cost-policy.js';
import {validateProductCode} from './product-code.js';
import {groupExistingProductsBySize,setGroupedProductSize,formatSizeCm,validSizeCm} from './size-groups.js';
import {groupOrders,ungroupOrders} from './order-groups.js';
import {validateColorsFor} from '../public/color-options.js';
import {optionalSupplyFor,validateOptionalSupply,calculateOptionalSupply} from '../public/optional-supply.js';
import {linkPurchaseToPackaging,syncLinkedPurchaseReception} from './packaging-link.js';
import {normalizeCategory,DEFAULT_CATEGORIES} from './categories.js';
import {validFilamentHex,validFilamentFinish,validFilamentPalette} from '../public/filament-colors.js';

const N=x=>Number(x)||0;
import {BUSINESS_EXPENSE_CATEGORIES} from '../public/expense-categories.js';
const money=x=>Math.round((Number(x)||0)*100)/100;
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const dateChile=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const isoDate=v=>{const str=String(v||'');return /^\d{2}\/\d{2}\/\d{4}$/.test(str)?str.slice(6)+'-'+str.slice(3,5)+'-'+str.slice(0,2):str.slice(0,10)};
const displayDate=v=>{const x=isoDate(v);return /^\d{4}-\d{2}-\d{2}$/.test(x)?x.slice(8)+'/'+x.slice(5,7)+'/'+x.slice(0,4):x};
const numeric=(v,name,zero=false)=>{if(v===undefined||v===null||v===''||!Number.isFinite(Number(v))||(zero?Number(v)<0:Number(v)<=0))fail('Revisa '+name+'.');return Number(v)};
const uniqRows=list=>Math.max(5,...(list||[]).map(x=>N(x.row)))+1;
const monthKey=source=>isoDate(source).slice(0,7);
const inStock=(state,color)=>state.inventory.find(x=>x.color===color);
// Actualiza referencias por nombre en todo el estado operativo y los costos congelados.
// El auditBaseline original permanece inalterado, para conservar la importación histórica.
function renameFilamentLinks(data,oldName,newName){
 const walk=root=>{
  const seen=new WeakSet(),pending=[root];
  while(pending.length){
   const node=pending.pop();
   if(!node||typeof node!=='object'||seen.has(node))continue;
   seen.add(node);
   if(!Array.isArray(node)){
    if(node.color===oldName)node.color=newName;
    if(Array.isArray(node.allowedColors))
     node.allowedColors=node.allowedColors.map(x=>x===oldName?newName:x);
    if(node.type==='threshold'&&node.id===oldName)node.id=newName;
   }
   for(const value of Object.values(node))if(value&&typeof value==='object')pending.push(value);
  }
 };
 walk(data.state);
 walk(data.lockedCosts);
 const opening=data.inventoryCostOpening;
 if(opening&&Object.hasOwn(opening,oldName)){
  opening[newName]=opening[oldName];
  delete opening[oldName];
 }
}
const tariffFor=(data,date)=>activeElectricityTariff(data.energy?.tariffs||[],date+'T23:59:59Z');
const priced=(data)=>{if(!(N(data.energy?.averageWatts)>0 && data.energy?.tariffs?.length))return false;try{tariffFor(data,dateChile());return true}catch{return false}};
const roundPercent=(value)=>Math.round(value*100)/100;
const summary=(month,state)=>{month.profitAfterPackaging=money(N(month.profit)-N(month.packagingCost));month.titheAfterPackaging=money(Math.max(0,month.profitAfterPackaging)*N(state.settings.tithePercent||.1));month.afterTitheAfterPackaging=money(month.profitAfterPackaging-month.titheAfterPackaging);month.tithe=money(Math.max(0,N(month.profit))*N(state.settings.tithePercent||.1));month.afterTithe=money(N(month.profit)-month.tithe);month.profitability=month.sales?month.profitAfterPackaging/(month.sales-month.vat||1):0};
function monthRecord(state,date){
 const key=monthKey(date);
 if(!/^\d{4}-\d{2}$/.test(key))fail('Fecha del registro inválida.');
 let m=state.months.find(x=>monthKeyOf(x)===key);
 if(!m){
  const [y,mo]=key.split('-').map(Number);
  m={key:new Intl.DateTimeFormat('es-CL',{month:'short',year:'numeric'}).format(new Date(Date.UTC(y,mo-1,1))),monthId:key,index:state.months.length,sales:0,vat:0,production:0,expenses:0,waste:0,profit:0,tithe:0,afterTithe:0,suggestedSavings:0,saved:0,liabilities:0,profitability:0,minUnits:0,minSales:0,packagingCost:0};
  state.months.push(m);
 }
 return m;
}
// Compras en cuotas: cada cuota se suma a «Cuotas y obligaciones» de su mes.
// Solo Equipo, Herramientas y Otros pueden además contarse como gasto del estado de resultado:
// el filamento y los insumos ya entran al costo de cada producto, y contarlos aquí los duplicaría.
const EXPENSE_CATEGORIES=['Equipo','Herramientas','Otros'];
function applyInstallments(state,purchase,plan,countAsExpense){
 if(!plan.length)return;
 const asExpense=countAsExpense&&EXPENSE_CATEGORIES.includes(purchase.category);
 state.extras||={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
 state.extras.expenses||=[];
 purchase.installments=plan.map(p=>({n:p.n,date:p.date,amount:p.amount,asExpense}));
 for(const p of plan){
  const m=monthRecord(state,p.date);
  m.liabilities=money(N(m.liabilities)+p.amount);
  if(asExpense){
   state.extras.expenses.push({type:'expense',id:randomUUID(),date:p.date,month:p.month,amount:p.amount,
    data:{note:`Cuota ${p.n}/${p.of} · ${purchase.description||purchase.supplier||purchase.category}`,purchaseRow:purchase.row,installment:p.n}});
   m.expenses=money(N(m.expenses)+p.amount);m.profit=money(N(m.profit)-p.amount);
  }
  summary(m,state);
 }
}
function applyFinancial(state,order,direction){
 const m=monthRecord(state,order.date);m.sales=money(N(m.sales)+direction*N(order.gross));m.vat=money(N(m.vat)+direction*N(order.iva));m.production=money(N(m.production)+direction*N(order.cost));m.profit=money(N(m.profit)+direction*N(order.profit));m.packagingCost=money(N(m.packagingCost)+direction*N(order.packagingCost));summary(m,state);
}
function rebuildStock(state,data){
 for(const inv of state.inventory){
  const received=state.purchases.filter(x=>x.category==='Filamento'&&x.color===inv.color&&x.received);
  inv.purchases=money(received.reduce((a,x)=>a+N(x.grams),0));
  // Promedio móvil: conserva el precio histórico de apertura y agrega únicamente compras nuevas.
  const opening=data?.inventoryCostOpening?.[inv.color];
  if(opening){
   const recent=received.filter(x=>x.origin==='postgres');
   const grams=recent.reduce((a,x)=>a+N(x.grams),0);
   const cost=recent.reduce((a,x)=>a+N(x.total),0);
   const baseGrams=N(opening.grams);
   if(baseGrams+grams>0)inv.costPerGram=money((baseGrams*N(opening.clpPerGram)+cost)/(baseGrams+grams));
  }
  inv.printed=0;inv.reserved=0;inv.waste=money((state.wasteLogs||[]).filter(x=>x.color===inv.color).reduce((a,x)=>a+N(x.grams),0));
  for(const order of state.sales){
   if(order.status==='Cancelado')continue;
   const grams=(order.colors||[]).filter(x=>x.color===inv.color).reduce((a,x)=>a+N(x.grams),0);
   if(['Por hacer','Imprimiendo'].includes(order.status))inv.reserved+=grams;
   else if(['Impreso','Por entregar','Entregado'].includes(order.status))inv.printed+=grams;
  }
  inv.physical=money(N(inv.initial)+inv.purchases-inv.printed-inv.waste);
  inv.available=money(inv.physical-inv.reserved);
  inv.toBuy=Math.max(0,Math.ceil(N(inv.minimum||200)-inv.available));
  inv.needsRestock=inv.available<N(inv.minimum||200);
  inv.status=inv.available<0?'COMPRAR':inv.needsRestock?'STOCK BAJO':'OK';
 }
}
function rebuildPackaging(state){
 const pack=state.packaging||{items:[],purchases:[],assignments:[]};pack.items||=[];pack.purchases||=[];pack.assignments||=[];
 for(const item of pack.items){
  // Los registros anteriores a la clasificación no tenían kind: son empaques.
  item.kind=String(item.kind||'empaque').trim().toLowerCase();
  if(!['empaque','insumo'].includes(item.kind))item.kind='empaque';
  const incoming=pack.purchases.filter(x=>x.code===item.code&&x.received);
  item.purchased=incoming.reduce((sum,p)=>sum+N(p.quantity),0);
  const boughtCost=incoming.reduce((sum,p)=>sum+N(p.total),0);
  item.unitCost=money((N(item.initial)*N(item.initialUnitCost)+boughtCost)/Math.max(1,N(item.initial)+item.purchased));
  item.reserved=0;item.used=0;
  for(const order of state.sales){
   if(order.status==='Cancelado')continue;
   const assigned=(order.packaging||[]).filter(x=>x.code===item.code).reduce((sum,x)=>sum+N(x.quantity),0);
   if(['Por entregar','Entregado'].includes(order.status))item.used+=assigned;
   else item.reserved+=assigned;
  }
  item.physical=N(item.initial)+item.purchased-item.used;
  item.available=item.physical-item.reserved;
  item.status=item.available<0?'FALTANTE':item.available<N(item.minimum)?'STOCK BAJO':'OK';
 }
 pack.totalAvailable=pack.items.reduce((sum,x)=>sum+Math.max(0,N(x.available)),0);
 pack.lowStock=pack.items.filter(x=>x.status!=='OK').length;
 state.packaging=pack;
}
function recomputeGoal(state,data){
 const g=state.goal||{};const saves=state.extras?.savings||[];
 if(saves.length||N(data?.openingSavingsAdjustment)!==0)
  g.actualSaved=money(N(g.initialSaved)+N(data?.openingSavingsAdjustment)+saves.reduce((a,x)=>a+N(x.amount),0));
 g.left=Math.max(0,N(g.price)-N(g.actualSaved));
 g.progress=g.price?Math.min(1,g.actualSaved/g.price):0;
 g.monthlySavings=N(g.estimatedMonthlySales)*N(g.percent);
 g.monthsLeft=g.monthlySavings?Math.ceil(g.left/g.monthlySavings):'Sin proyección';
 state.goal=g;
}
function calculateCurrentProductPrices(state,data){
 if(!priced(data))return;
 const tariff=tariffFor(data,dateChile());
 for(const p of state.products){
  const breakdown=recipeCost(p,state.inventory,state.packaging.items,{
   averageWatts:data.energy.averageWatts,clpPerKwh:tariff.clpPerKwh
  });
  p.filamentCost=breakdown.filament;
  p.electricityUnitCost=breakdown.electricity;
  // Campo de compatibilidad: aquí están empaque + todos los insumos fijos.
  p.packagingUnitCost=breakdown.packagingAndSupplies;
  p.unitCost=breakdown.unitCost;
  p.profit=money(N(p.price)-p.unitCost);
  p.margin=p.price?p.profit/p.price:0;
  p.costIncomplete=!breakdown.complete;
  p.missingCostInputs=breakdown.missing;
 }
}
export function projectDatabaseState(data){
 const state=structuredClone(data.state);
 state.dataBackend='postgres';delete state.sheetUrl;
 state.energy={averageWatts:data.energy?.averageWatts??null,tariffs:data.energy?.tariffs||[]};
 state.features={...(state.features||{}),extraStorage:true,packaging:true,variants:true,categories:true};
 state.extras||={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
 state.extras.enabled=true;state.extras.cashByMonth||={};
 state.packaging||={enabled:true,items:[],purchases:[],assignments:[]};
 state.packaging.enabled=true;
 state.catalogCategories||=[...DEFAULT_CATEGORIES];
 state.changeLog=(data.changeLog||[]).slice(0,300);
 state.quoteDrafts=Array.isArray(data.quoteDrafts)?structuredClone(data.quoteDrafts):[];
 state.costSimulations=structuredClone(listCostSimulations(data));
 state.commercial=structuredClone(commercialState(data));
 state.cfoOperations=structuredClone(validOperations(data.cfoOperations));
 state.recipeVersions=Object.fromEntries(Object.entries(data.recipeVersions||{}).map(([code,records])=>
  [code,{version:records[records.length-1]?.version||0,changedAt:records[records.length-1]?.at||null}]));
 state.productionTracking=productionSummaryFor(data);
 rebuildStock(state,data);rebuildPackaging(state);recomputeGoal(state,data);calculateCurrentProductPrices(state,data);
 return businessInsights(state);
}
export function createImportedState(source){
 if(!Array.isArray(source?.products)||!Array.isArray(source?.sales)||!Array.isArray(source?.inventory)||!Array.isArray(source?.months))fail('La exportación no contiene los módulos necesarios.',400);
 const state=structuredClone(source);
 state.extras||={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
 state.extras.savings||=[];
 const openingSavingsAdjustment=!state.extras.savings.length?
  money(N(state.goal?.actualSaved)-N(state.goal?.initialSaved)):0;
 const inventoryCostOpening=Object.fromEntries(state.inventory.map(inv=>[inv.color,{
  grams:N(inv.initial)+N(inv.purchases),clpPerGram:N(inv.costPerGram)
 }]));
 return {state,energy:{averageWatts:null,tariffs:[]},lockedCosts:{},inventoryCostOpening,openingSavingsAdjustment,
  migration:{source:'Google Sheets',at:new Date().toISOString()},auditBaseline:structuredClone(source)};
}
function updatedGoal(state,input,data){
 for(const key of ['machine','price','initialSaved','estimatedMonthlySales','percent'])if(input[key]!==undefined){
  state.goal[key]=key==='machine'?String(input[key]).slice(0,100):numeric(input[key],key,true);
 }
 recomputeGoal(state,data);
}
function normalizePersonalizationFields(value){
 if(value==null)return [];
 if(!Array.isArray(value)||value.length>4)fail('Configura hasta cuatro campos de personalización.');
 const out=value.map(v=>({
  label:String(v?.label||'').trim(),type:String(v?.type||'text'),
  required:v?.required===true,placeholder:String(v?.placeholder||'').trim()
 })).filter(v=>v.label);
 if(out.some(v=>v.label.length>70||v.placeholder.length>140||!['text','textarea','date'].includes(v.type)))fail('Revisa los campos de personalización.');
 if(new Set(out.map(v=>v.label.toLocaleLowerCase('es-CL'))).size!==out.length)fail('No repitas nombres de campos de personalización.');
 return out;
}
// Un producto con nombre en relieve siempre pide el nombre al cliente.
function withNameField(fields,nameRelief){
 if(!nameRelief)return fields;
 const label=nameRelief.fieldLabel;
 const rest=fields.filter(f=>f.label.toLocaleLowerCase('es-CL')!==label.toLocaleLowerCase('es-CL'));
 if(rest.length>=4)fail('Quita un campo de personalización: el nombre en relieve ocupa uno.');
 return [{label,type:'text',required:true,placeholder:'Ej: Juan Pablo'},...rest];
}
function normalizeFixedSupplies(value,resources=[],defaultPackaging=null){
 if(value===undefined||value===null)return [];
 if(!Array.isArray(value)||value.length>6)fail('Se permiten hasta seis insumos fijos por producto.');
 const items=value.filter(x=>x?.code).map(x=>{
  const code=String(x.code);
  const material=resources.find(p=>p.code===code&&p.active!==false&&p.kind==='insumo');
  if(!material)fail('El insumo fijo '+code+' no existe o no está activo.');
  const quantity=numeric(x.quantityPerUnit,'cantidad del insumo fijo');
  if(quantity>10000||Math.abs(quantity*10000-Math.round(quantity*10000))>.000001)
   fail('El consumo de insumos admite hasta cuatro decimales y un máximo de 10.000 por producto.');
  return {code,quantityPerUnit:money(quantity*10000)/10000};
 });
 if(new Set(items.map(x=>x.code)).size!==items.length)fail('No repitas el mismo insumo fijo.');
 if(defaultPackaging?.code&&items.some(x=>x.code===defaultPackaging.code))
  fail('Un material no puede estar dos veces como insumo y empaque fijo.');
 return items;
}
function newProduct(state,input,{editingCode=null}={}){
 const code=validateProductCode(input.code,state.products,editingCode);
 const colors=(input.colors||[]).filter(x=>x.color&&N(x.grams)>0);
 const allowedColors=Array.isArray(input.allowedColors)?
  [...new Set(input.allowedColors.map(c=>String(c||'').trim()).filter(Boolean))]:[];
 for(const c of allowedColors)if(!inStock(state,c))fail('El color disponible '+c+' no está registrado en el inventario.');
 if(!colors.length||colors.length>3)fail('Registra de uno a tres colores con sus gramos.');
 if(new Set(colors.map(x=>x.color)).size!==colors.length)fail('No repitas colores.');
 for(const c of colors){if(!inStock(state,c.color))fail('El color '+c.color+' no está registrado.');numeric(c.grams,'gramos');}
 const name=String(input.name||'').trim();if(!name)fail('Ingresa el nombre del producto.');
 const nameRelief=normalizeNameRelief(input.nameRelief,fail);
 return {row:uniqRows(state.products),code,name,dimensions:String(input.dimensions||''),
  price:numeric(input.price,'precio'),colors,allowedColors,grams:colors.reduce((sum,c)=>sum+N(c.grams),0),
  hours:numeric(input.hours,'horas de impresión',true),
  // Campo histórico: no se crean imanes automáticamente. En productos nuevos,
  // solo se usan si están registrados y seleccionados como insumos fijos/opcionales.
  // Se conserva el valor heredado al editar para no alterar datos antiguos.
  magnets:editingCode?N(input.magnets):0,
  extras:N(input.extras),imageUrl:String(input.imageUrl||''),imagePublicId:String(input.imagePublicId||''),
  defaultPackaging:input.defaultPackaging?.code?{
   code:String(input.defaultPackaging.code),
   quantityPerUnit:numeric(input.defaultPackaging.quantityPerUnit||1,'cantidad de empaque')
  }:null,
  fixedSupplies:normalizeFixedSupplies(input.fixedSupplies,state.packaging?.items||[],input.defaultPackaging),
  optionalSupply:validateOptionalSupply(input.optionalSupply,state.packaging?.items||[]),
  personalizationFields:withNameField(normalizePersonalizationFields(input.personalizationFields),nameRelief),
  nameRelief,
  baseCode:code,variantLabel:'Principal · colores a elección',variantMode:'LIBRE',
  category:'Sin categoría',active:true,isVariant:false};
}
function validateOrder(state,input,data){
 const product=state.products.find(x=>x.code===input.code&&x.active!==false);
 if(!product)fail('Selecciona un producto válido.');
 if(!priced(data))fail('Configura primero la potencia promedio y la tarifa eléctrica en Configuración.',409);
 const quantity=numeric(input.quantity,'cantidad');if(!Number.isInteger(quantity))fail('Cantidad debe ser entera.');
 const actualColors=(product.colors||[]).filter(x=>N(x.grams)>0).map((c,i)=>({color:input.colors?.[i]||c.color,grams:N(c.grams)*quantity}));
 if(product.variantMode==='FIJA'&&actualColors.some((c,i)=>c.color!==product.colors[i].color))fail('La variante tiene colores fijos.');
 validateColorsFor(product,state.products,actualColors.map(x=>x.color));
 const q=currentQuote(data,{code:product.code,quantity,price:input.price,boleta:input.boleta,colors:actualColors.map(x=>x.color),packaging:input.packaging||[],hoursPerDay:10});
 const gross=q.gross,paid=input.payment==='Pagado'?gross:0;
 const sale={row:uniqRows(state.sales),date:displayDate(input.date||dateChile()),client:String(input.client||'').trim(),
  code:product.code,product:product.name,detail:String(input.detail||''),quantity,price:q.unitPrice,gross:q.gross,
  boleta:q.boleta,iva:q.vat,net:q.net,unitCost:money((q.cost-q.packagingCost)/quantity),cost:q.cost-q.packagingCost,
  profit:money(q.net-(q.cost-q.packagingCost)),margin:q.net?(q.net-(q.cost-q.packagingCost))/q.net:0,
  payment:input.payment||'Pendiente',status:input.status||'Por hacer',colors:actualColors,
  totalGrams:actualColors.reduce((sum,x)=>sum+x.grams,0),stockAlert:'OK',
  phone:String(input.phone||''),delivery:String(input.delivery||''),paidAmount:paid,
  balance:Math.max(0,gross-paid),paymentInferred:false,packaging:[],
  packagingCost:0,costFrozen:true,titheDone:false,variantLabel:product.variantLabel,
  tithe:money(Math.max(0,q.profit)*N(state.settings.tithePercent||.1)),
  profitLocked:money(q.net-(q.cost-q.packagingCost)),tithePending:0};
 return {sale,quote:q};
}
// Un pedido tiene un solo número, cliente, cobro, avance y registro financiero,
// pero puede contener varias líneas de productos y precios independientes.
function validateMultiOrder(state,input,data){
 const entries=input.items;
 if(!Array.isArray(entries)||entries.length<1||entries.length>15)
  fail('Agrega entre 1 y 15 productos al pedido.');
 const items=[],packages=new Map(),gramsByColor=new Map();
 let subtotal=0,productionCost=0,totalQuantity=0,totalHours=0;
 const status=String(input.status||'Por hacer');
 if(!['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado'].includes(status))
  fail('Estado de pedido inválido.');
 const boleta=String(input.boleta||'No');
 for(const [index,entry] of entries.entries()){
  if(!entry||typeof entry!=='object')fail('Producto '+(index+1)+' inválido.');
  const source=state.products.find(p=>p.code===entry.code&&p.active!==false&&!p.archivedAt);
  if(!source)fail('El producto '+(index+1)+' no está disponible.',409);
  const definitions=source.personalizationFields?.length?source.personalizationFields:
   state.products.find(p=>p.code===source.baseCode&&!p.isVariant)?.personalizationFields||[];
  const provided=Array.isArray(entry.personalization)?entry.personalization:[];
  const safePersonalization=definitions.map(field=>{
   const value=String(provided.find(x=>x?.label===field.label)?.value||'').trim();
   if(value.length>250)fail('Personalización '+field.label+': máximo 250 caracteres.');
   if(field.required&&!value)fail('Personalización obligatoria: '+field.label+'.');
   if(field.type==='date'&&value&&!/^\d{4}-\d{2}-\d{2}$/.test(value))fail('Fecha personalizada inválida: '+field.label+'.');
   return {label:field.label,value,type:field.type};
  }).filter(x=>x.value);
  const option=optionalSupplyFor(source,state.products);
  const extra=calculateOptionalSupply(option,entry.addOnUnits??0,entry.quantity,state.packaging?.items||[]);
  const adjustedPrice=numeric(entry.price,'precio unitario')+extra.price/Number(entry.quantity);
  const {sale,quote:q}=validateOrder(state,{...input,...entry,price:adjustedPrice,boleta,packaging:[]},data);
  subtotal=money(subtotal+q.gross);productionCost=money(productionCost+sale.cost);
  totalQuantity+=sale.quantity;
  const hours=N(source.hours)*sale.quantity;totalHours+=hours;
  const entryColors=(sale.colors||[]).map(c=>({color:c.color,grams:N(c.grams)}));
  for(const c of entryColors)gramsByColor.set(c.color,money(N(gramsByColor.get(c.color))+c.grams));
  for(const p of q.packaging){
   const previous=packages.get(p.code)||{code:p.code,quantity:0};
   previous.quantity+=N(p.quantity);packages.set(p.code,previous);
  }
  if(extra.consumed>0){
   const previous=packages.get(extra.code)||{code:extra.code,quantity:0};
   previous.quantity=money(previous.quantity+extra.consumed);
   packages.set(extra.code,previous);
  }
  items.push({code:source.code,product:source.name,variantLabel:source.variantLabel||'',
   quantity:sale.quantity,unitPrice:q.unitPrice,catalogUnitPrice:N(source.price),
   subtotal:q.gross,productionCost:sale.cost,colors:entryColors,totalGrams:sale.totalGrams,
   hours,priceAdjusted:Math.abs(q.unitPrice-N(source.price))>.001,
   personalization:safePersonalization,
   baseUnitPrice:N(entry.price),optionalSupply:extra.selected?{
    code:extra.code,label:extra.label,units:extra.selected,consumed:extra.consumed,
    saleAmount:extra.price
   }:null});
 }
 if(packages.size>40)fail('El pedido utiliza más de cuarenta materiales diferentes. Revisa las recetas.',409);
 const rushFee=input.rushFee===undefined||input.rushFee===''?0:numeric(input.rushFee,'recargo de urgencia',true);
 if(rushFee>100000000)fail('El recargo de urgencia excede el máximo.');
 const gross=money(subtotal+rushFee);
 const rate=N(state.settings.iva||.19);
 const iva=boleta==='Sí'?money(gross*rate/(1+rate)):0;
 const net=money(gross-iva),profit=money(net-productionCost);
 const paid=input.payment==='Pagado'?gross:0;
 const first=items[0];
 const sale={row:uniqRows(state.sales),date:displayDate(input.date||dateChile()),
  client:String(input.client||'').trim(),code:first.code,
  product:items.length===1?first.product
   :new Set(items.map(i=>i.code)).size===1?first.product+' · '+items.length+' colores'
   :'Pedido de '+new Set(items.map(i=>i.code)).size+' productos',
  detail:String(input.detail||''),quantity:totalQuantity,price:first.unitPrice,
  items,subtotal,rushFee,urgencyNote:String(input.urgencyNote||'').trim().slice(0,180),
  gross,boleta,iva,net,unitCost:totalQuantity?money(productionCost/totalQuantity):0,
  cost:productionCost,profit,profitLocked:profit,margin:net?profit/net:0,
  payment:input.payment||'Pendiente',status,
  colors:[...gramsByColor.entries()].map(([color,grams])=>({color,grams})),
  totalGrams:money([...gramsByColor.values()].reduce((sum,x)=>sum+x,0)),stockAlert:'OK',
  phone:String(input.phone||''),delivery:String(input.delivery||''),
  paidAmount:paid,balance:Math.max(0,money(gross-paid)),paymentInferred:false,
  packaging:[],packagingCost:0,costFrozen:true,titheDone:false,
  variantLabel:items.length===1?first.variantLabel:'',
  tithe:money(Math.max(0,profit)*N(state.settings.tithePercent||.1)),tithePending:0};
 if(!sale.client)fail('Ingresa el nombre del cliente.');
 return {sale,packaging:[...packages.values()],snapshots:items.map(item=>({
  code:item.code,unitPrice:item.unitPrice,catalogUnitPrice:item.catalogUnitPrice,
  quantity:item.quantity,cost:item.productionCost,hours:item.hours,
  colors:item.colors,optionalSupply:item.optionalSupply,personalization:item.personalization
 }))};
}

// Mantener el costo y consumo histórico de una combinación que ya existía.
// Si el cliente cambia la cantidad, se escala su receta original. Solo las
// líneas nuevas emplean los costos actuales. Evita recotizar pedidos antiguos.
function originalOrderEntries(order){
 if(Array.isArray(order.items)&&order.items.length)return order.items;
 return [{code:order.code,quantity:order.quantity,unitPrice:order.price,
   colors:order.colors||[],totalGrams:order.totalGrams,productionCost:order.cost,
   hours:0,product:order.product}];
}
function orderRecipeKey(item){
 return JSON.stringify([item.code,(item.colors||[]).map(c=>c.color)]);
}
function keepPriorLineCosts(previous,next){
 const originals=new Map();
 for(const old of originalOrderEntries(previous)){
  const key=orderRecipeKey(old),qty=N(old.quantity);
  if(qty<=0)continue;
  if(!originals.has(key))originals.set(key,{quantity:0,cost:0,hours:0,grams:new Map()});
  const entry=originals.get(key);
  entry.quantity+=qty;entry.cost+=N(old.productionCost);
  entry.hours+=N(old.hours);
  for(const c of old.colors||[])
   entry.grams.set(c.color,N(entry.grams.get(c.color))+N(c.grams));
 }
 for(const item of next.items){
  const old=originals.get(orderRecipeKey(item));
  if(!old||old.quantity<=0)continue;
  const multiplier=N(item.quantity)/old.quantity;
  item.productionCost=money(old.cost*multiplier);
  item.hours=money(old.hours*multiplier);
  item.colors=[...old.grams.entries()].map(([color,grams])=>({color,grams:money(grams*multiplier)}));
  item.totalGrams=money(item.colors.reduce((s,c)=>s+N(c.grams),0));
 }
 const grouped=new Map();
 next.cost=money(next.items.reduce((sum,item)=>sum+N(item.productionCost),0));
 next.totalGrams=money(next.items.reduce((sum,item)=>sum+N(item.totalGrams),0));
 for(const item of next.items)for(const c of item.colors||[])
  grouped.set(c.color,money(N(grouped.get(c.color))+N(c.grams)));
 next.colors=[...grouped.entries()].map(([color,grams])=>({color,grams}));
 next.unitCost=next.quantity?money(next.cost/next.quantity):0;
 next.profit=money(next.net-next.cost);
 next.profitLocked=next.profit;
 next.margin=next.net?next.profit/next.net:0;
}
// No se crean pagos ni pedidos nuevos. El registro original mantiene su ID,
// los abonos, la bolsa asignada y su estado de producción.
function editOrderContents(data,input){
 const state=data.state,row=Number(input.row);
 const original=state.sales.find(o=>Number(o.row)===row);
 if(!original)fail('Pedido no encontrado.',404);
 if(!['Por hacer','Imprimiendo','Impreso'].includes(original.status))
  fail('Puedes editar el contenido hasta Impreso inclusive. Para pedidos Por entregar o Entregados, registra otro pedido y agrúpalos.',409);
 if(original.titheDone)fail('El diezmo ya figura como entregado. Revisa la conciliación antes de cambiar este pedido.',409);
 if(original.paidAmount===null||!Number.isFinite(Number(original.paidAmount)))
  fail('Concilia primero los pagos históricos del pedido.',409);
 if(original.payment==='Pagado'&&N(original.paidAmount)<N(original.gross)-.01)
  fail('El pedido figura pagado, pero el monto recibido no está conciliado.',409);
 if(Number(input.expectedVersion)!==N(original.contentsVersion)
   ||Number(input.expectedGross)!==N(original.gross)
   ||Number(input.expectedPaid)!==N(original.paidAmount)
   ||String(input.expectedStatus)!==String(original.status))
  fail('Este pedido cambió desde que abriste el editor. Cierra y vuelve a abrirlo para evitar sobrescribir cambios.',409);
 const client=String(input.client||'').trim();
 if(!client||client.length>150)fail('Ingresa un cliente válido (máximo 150 caracteres).');
 if((state.orderGroups||[]).some(g=>g.rows.includes(row))&&
    client.toLocaleLowerCase('es-CL')!==String(original.client).trim().toLocaleLowerCase('es-CL'))
  fail('Para cambiar el cliente, desagrupa primero este pedido.',409);
 if(typeof input.detail!=='string'||input.detail.length>3000)fail('Observaciones: máximo 3.000 caracteres.');
 // Quitar temporalmente el pedido antiguo al cotizar libera sus reservas.
 const trial=structuredClone(data);
 trial.state.sales=trial.state.sales.filter(o=>Number(o.row)!==row);
 // El empaque existente se conserva. No se asigna de nuevo el empaque
 // predeterminado del catálogo ni se contabiliza otra compra.
 for(const product of trial.state.products)product.defaultPackaging=null;
 const nextValidation=validateMultiOrder(trial.state,{
  ...input,boleta:original.boleta,date:isoDate(original.date),
  status:original.status,payment:'Pendiente',packaging:[]
 },trial);
 const next=nextValidation.sale;
 const paid=N(original.paidAmount);
 if(next.gross+0.01<paid)
  fail('El nuevo total ('+Math.round(next.gross)+' CLP) sería menor que lo ya pagado ('+
    Math.round(paid)+' CLP). Registra o concilia la devolución antes de reducir el pedido.',409);
 // Conservar valores históricos de recetas que no han cambiado de color/código.
 keepPriorLineCosts(original,next);
 const preserved=structuredClone(original);
 const packageCost=N(original.packagingCost);
 const previousBags=(original.packaging||[]).filter(p=>
  state.packaging.items.find(x=>x.code===p.code)?.kind!=='insumo');
 const nextSupplies=nextValidation.packaging.filter(p=>
  state.packaging.items.find(x=>x.code===p.code)?.kind==='insumo');
 next.packaging=structuredClone(original.packaging||[]);
 next.packagingCost=packageCost;
 next.profitAfterPackaging=money(next.profit-packageCost);
 next.tithe=money(Math.max(0,next.profit)*N(state.settings.tithePercent||.1));
 next.titheAfterPackaging=money(Math.max(0,next.profitAfterPackaging)*N(state.settings.tithePercent||.1));
 next.date=original.date;next.row=row;next.status=original.status;next.boleta=original.boleta;
 next.paidAmount=paid;next.balance=Math.max(0,money(next.gross-paid));
 next.payment=next.balance<.01?'Pagado':paid>0?'Abono':'Pendiente';
 next.paymentInferred=original.paymentInferred;
 next.titheDone=original.titheDone;
 next.costFrozen=true;
 next.contentsVersion=N(original.contentsVersion)+1;
 next.contentsHistory=[...(original.contentsHistory||[]),{
  changedAt:new Date().toISOString(),gross:original.gross,cost:original.cost,
  quantity:original.quantity,items:structuredClone(originalOrderEntries(original)),
  detail:original.detail||'',client:original.client
 }].slice(-30);
 next.priceHistory=original.priceHistory||[];
 const costSnapshot=structuredClone(data.lockedCosts?.[row]||null);
 applyFinancial(state,preserved,-1);
 Object.assign(original,next);
 applyFinancial(state,original,1);
 assignOrderPackaging(state,row,[...previousBags,...nextSupplies]);
 data.lockedCosts||={};
 data.lockedCosts[row]={
  cost:money(next.cost+N(original.packagingCost)),createdAt:costSnapshot?.createdAt||new Date().toISOString(),
  revisedAt:new Date().toISOString(),quantity:next.quantity,totalPrice:next.gross,
  original:costSnapshot?.original??costSnapshot,
  items:next.items.map(item=>({code:item.code,quantity:item.quantity,
   unitPrice:item.unitPrice,colors:item.colors,cost:item.productionCost,hours:item.hours})),
  electricity:costSnapshot?.electricity||{averageWatts:data.energy?.averageWatts}
 };
 return {row,gross:next.gross,quantity:next.quantity,balance:next.balance,
  itemCount:next.items.length,contentsVersion:next.contentsVersion};
}

function changeOrderPricing(state,order,input){
 if(order.status==='Cancelado')fail('No se pueden modificar precios de un pedido cancelado.',409);
 if(order.titheDone)fail('Este pedido tiene el diezmo marcado como entregado. Revisa su conciliación antes de modificar precios.',409);
 if(order.paidAmount===null||!Number.isFinite(Number(order.paidAmount)))
  fail('Concilia primero los pagos históricos de este pedido.',409);
 const entries=Array.isArray(order.items)&&order.items.length?order.items:
   [{code:order.code,product:order.product,quantity:order.quantity,unitPrice:order.price,
     subtotal:money(N(order.price)*N(order.quantity)),productionCost:N(order.cost)}];
 const prices=input.prices;
 if(!Array.isArray(prices)||prices.length!==entries.length)
  fail('Debes indicar el precio de cada producto del pedido.');
 const adjusted=entries.map((entry,index)=>{
  const unitPrice=numeric(prices[index],'precio unitario del producto '+(index+1));
  if(unitPrice>100000000)fail('Precio unitario fuera de rango.');
  return {...entry,unitPrice,subtotal:money(unitPrice*N(entry.quantity)),
   priceAdjusted:Math.abs(unitPrice-N(entry.catalogUnitPrice??entry.unitPrice))>.001};
 });
 const subtotal=money(adjusted.reduce((sum,item)=>sum+item.subtotal,0));
 const rushFee=input.rushFee===undefined?N(order.rushFee):numeric(input.rushFee,'recargo de urgencia',true);
 if(rushFee>100000000)fail('Recargo de urgencia fuera de rango.');
 const gross=money(subtotal+rushFee),paid=N(order.paidAmount);
 if(gross+0.01<paid)fail('El total no puede quedar por debajo de lo ya pagado ('+Math.round(paid)+' CLP).',409);
 const rate=N(state.settings.iva||.19);
 const iva=order.boleta==='Sí'?money(gross*rate/(1+rate)):0;
 const net=money(gross-iva),profit=money(net-N(order.cost));
 const previous={gross:order.gross,subtotal:order.subtotal??money(N(order.price)*N(order.quantity)),
  rushFee:N(order.rushFee),iva:order.iva,net:order.net,profit:order.profit,
  recordedAt:new Date().toISOString()};
 order.priceHistory||=[];order.priceHistory.push(previous);
 if(Array.isArray(order.items)&&order.items.length)order.items=adjusted;
 order.price=adjusted[0].unitPrice;order.subtotal=subtotal;order.rushFee=rushFee;
 order.urgencyNote=String(input.urgencyNote??order.urgencyNote??'').trim().slice(0,180);
 order.gross=gross;order.iva=iva;order.net=net;order.profit=profit;order.profitLocked=profit;
 order.margin=net?profit/net:0;
 order.balance=Math.max(0,money(gross-paid));
 order.payment=order.balance<.01?'Pagado':paid>0?'Abono':'Pendiente';
 order.profitAfterPackaging=money(profit-N(order.packagingCost));
 order.tithe=money(Math.max(0,profit)*N(state.settings.tithePercent||.1));
 order.titheAfterPackaging=money(Math.max(0,order.profitAfterPackaging)*N(state.settings.tithePercent||.1));
 return {row:order.row,gross,subtotal,rushFee,balance:order.balance};
}

function assignOrderPackaging(state,row,lines){
 const order=state.sales.find(x=>x.row===row);if(!order)fail('Pedido no encontrado.',404);
 const old=N(order.packagingCost),newLines=[];
 const positive=(lines||[]).filter(x=>x.code&&N(x.quantity)>0);
 if(positive.length>40||new Set(positive.map(x=>x.code)).size!==positive.length)
  fail('Revisa los materiales: máximo cuarenta tipos distintos por pedido.');
 for(const l of positive){
  const item=state.packaging.items.find(x=>x.code===l.code&&x.active!==false);
  if(!item)fail('Empaque no encontrado.');
  const quantity=numeric(l.quantity,'cantidad de material');
  if(item.kind==='insumo'){
   if(Math.abs(quantity*10000-Math.round(quantity*10000))>.000001)
    fail('La cantidad del insumo admite máximo cuatro decimales.');
  }else if(!Number.isInteger(quantity))fail('La cantidad del empaque debe ser entera.');
  newLines.push({code:item.code,name:item.name,quantity,unitCost:N(item.unitCost)});
 }
 order.packaging=newLines;
 order.packagingCost=money(newLines.reduce((sum,x)=>sum+x.quantity*x.unitCost,0));
 order.profitAfterPackaging=money(N(order.profit)-order.packagingCost);
 order.titheAfterPackaging=money(Math.max(0,order.profitAfterPackaging)*N(state.settings.tithePercent||.1));
 const idx=state.packaging.assignments.findIndex(x=>N(x.orderRow)===row);
 if(idx>=0)state.packaging.assignments[idx]={orderRow:row,lines:newLines};
 else state.packaging.assignments.push({orderRow:row,lines:newLines});
 const m=monthRecord(state,order.date);m.packagingCost=money(N(m.packagingCost)+order.packagingCost-old);summary(m,state);
 rebuildPackaging(state);
 if(state.packaging.items.some(x=>x.available<0))fail('No alcanza el stock de empaque para esta asignación.',409);
 return {row,lines:newLines,cost:order.packagingCost};
}
export function applyDatabaseAction(data,action,input={}){
 const result=applyDatabaseActionCore(data,action,input);
 recordChange(data,action,input,result);
 return result;
}
function applyDatabaseActionCore(data,action,input={}){
 const state=data.state;
 // Las versiones iniciales de recetas importadas se denominan "primera observada":
 // no se inventa una historia anterior al sistema.
 const watchingRecipes=['create-product','patch-product','variant','sizes-save','group-existing-sizes','group-size-batch','create-order','edit-order-contents'].includes(action);
 if(watchingRecipes)data.recipeVersions=recordRecipeVersions(data.recipeVersions||{},state.products||[]);
 let result={ok:true};
 if(action==='save-cost-simulation'){
  // Recalcular el precio guardado contra costos vigentes, sin tocar inventario.
  const reference=projectDatabaseState(data);
  result=saveCostSimulation(data,input.input||input,{
   id:String(input.id||''),newId:randomUUID(),referenceState:reference
  });
  return result;
 } else if(action==='delete-cost-simulation'){
  return deleteCostSimulation(data,String(input.id||''));
 } else if(action==='save-contact'){
  result=saveContact(data,input);
 } else if(action==='public-catalog-settings'){
  result=setPublicCatalogSettings(data,input);
 } else if(action==='publish-product'){
  result=setPublishedProduct(data,input);
 } else if(action==='save-printer'){
  result=upsertPrinter(data,input);
 } else if(action==='confirm-production-plan'){
  // Solo acepta valores calculados en el servidor; rechaza duplicados por pedido.
  return confirmProductionAccordingToPlan(data,input);
 } else if(action==='record-production-observation'){
  // La observación no toca el estado de negocio, ni fuerza recálculos de stock.
  // Se guarda aparte y la próxima lectura calcula la comparación con el costo congelado.
  return recordProductionObservation(data,input);
 } else if(action==='save-cfo-operation'){
  const next=updateOperations(data.cfoOperations||[],input,state.products||[]);
  data.cfoOperations=next.records;result=next.entry;
 } else if(action==='delete-cfo-operation'){
  const current=data.cfoOperations||[];
  if(!current.some(x=>x.id===input.id))fail('Observación no encontrada.',404);
  data.cfoOperations=deleteOperation(current,String(input.id||''));
  result={id:input.id,deleted:true};
 } else if(action==='save-quote-draft'){
  const next=saveQuoteDraftList(data.quoteDrafts||[],input);
  data.quoteDrafts=next.items;result=next.entry;
 } else if(action==='quote-status'){
  data.quoteDrafts=setQuoteDraftStatus(data.quoteDrafts||[],String(input.id||''),String(input.status||''),{orderRow:input.orderRow});
  result=data.quoteDrafts.find(x=>x.id===input.id);
 } else if(action==='delete-quote-draft'){
  data.quoteDrafts=removeQuoteDraft(data.quoteDrafts||[],String(input.id||''));
  result={id:input.id,deleted:true};
 } else if(action==='set-energy'){
  const watts=numeric(input.averageWatts,'potencia promedio (W)');
  if(watts>2000)fail('Potencia fuera de rango.');
  if(!data.energy)data.energy={averageWatts:null,tariffs:[]};
  data.energy.averageWatts=watts;result={averageWatts:watts};
 } else if(action==='add-tariff'){
  const price=numeric(input.clpPerKwh,'tarifa $/kWh');
  const day=String(input.effectiveFrom||dateChile());
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day)))fail('Fecha de vigencia inválida.');
  data.energy||={averageWatts:null,tariffs:[]};
  data.energy.tariffs||=[];
  if(data.energy.tariffs.some(x=>x.effectiveFrom===day+'T00:00:00Z'))fail('Ya existe una tarifa desde esa fecha.',409);
  const entry={clpPerKwh:price,effectiveFrom:day+'T00:00:00Z',note:String(input.note||'').slice(0,140)};
  data.energy.tariffs.push(entry);result=entry;
 } else if(action==='create-product'){
  const product=newProduct(state,input);state.products.push(product);result={row:product.row};
 } else if(action==='group-existing-sizes'){
  result=groupExistingProductsBySize(state,input);
 } else if(action==='sizes-save'){
  // Tamaños de un producto cargados de una vez (tabla «Tamaños y precios»). Todo o nada.
  const base=state.products.find(x=>x.code===input.baseCode&&!x.isVariant);if(!base)fail('Producto base no encontrado.',404);
  if(base.active===false||base.archivedAt)fail('Restaura el producto antes de editar sus tamaños.',409);
  const rows=Array.isArray(input.rows)?input.rows:[];
  if(!rows.length||rows.length>12)fail('Agrega entre 1 y 12 tamaños.');
  if(state.products.some(p=>p.isVariant&&p.baseCode===base.code&&!p.sizeVariantGroup))
   fail('Este producto tiene variantes de receta. No se pueden mezclar con tamaños.',409);
  const trial=structuredClone(state),tbase=trial.products.find(x=>x.code===base.code);
  const baseSize=validSizeCm(input.baseSizeCm??tbase.sizeCm);
  const sizes=[baseSize,...rows.map(r=>validSizeCm(r.sizeCm))];
  if(new Set(sizes).size!==sizes.length)fail('Hay dos tamaños iguales. Cada medida debe ser distinta.');
  const groupName=String(input.groupName??tbase.name).trim();
  if(!groupName||groupName.length>100)fail('Escribe el nombre del producto principal (máximo 100 caracteres).');
  if(!tbase.sizeVariantGroup){tbase.nameBeforeSizeGrouping=tbase.name;tbase.name=groupName;tbase.sizeVariantGroup=true}
  tbase.sizeCm=baseSize;tbase.variantLabel=formatSizeCm(baseSize);
  const baseGrams=tbase.colors.reduce((a,c)=>a+N(c.grams),0);
  const saved=[];
  for(const r of rows){
   const existing=r.code?trial.products.find(x=>x.code===r.code&&x.isVariant&&x.baseCode===base.code):null;
   if(r.code&&!existing)fail('Uno de los tamaños ya no existe. Recarga la página.',409);
   const grams=r.grams===undefined||r.grams===''||r.grams===null?(existing?.grams??0):N(r.grams);
   if(!(grams>0))fail('Indica los gramos de cada tamaño.');
   // Mismos colores y proporción que el producto principal; solo cambia el total de gramos.
   const colors=existing&&(r.grams===undefined||r.grams===''||r.grams===null)?existing.colors
    :tbase.colors.filter(c=>N(c.grams)>0).map(c=>({color:c.color,grams:Math.round(grams*N(c.grams)/baseGrams*10)/10}));
   const out=applyDatabaseActionCore({...data,state:trial},'variant',{baseCode:base.code,code:existing?.code,sizeCm:r.sizeCm,
    dimensions:String(r.dimensions??existing?.dimensions??'').slice(0,80),mode:'LIBRE',active:true,
    price:r.price,hours:r.hours,colors});
   saved.push(out.code);
  }
  for(const v of trial.products.filter(p=>p.isVariant&&p.baseCode===base.code&&p.sizeVariantGroup))v.name=tbase.name+' '+formatSizeCm(v.sizeCm);
  state.products=trial.products;
  result={baseCode:base.code,codes:saved,count:saved.length};
 } else if(action==='group-size-batch'){
  const sources=Array.isArray(input.sources)?input.sources:[];
  if(!sources.length||sources.length>20)fail('Selecciona entre 1 y 20 productos para agrupar por tamaño.');
  if(new Set(sources.map(x=>x.code)).size!==sources.length)fail('Hay productos repetidos en la selección.');
  // Agrupación atómica en una copia.
  const trial=structuredClone(state);
  const changes=sources.map(x=>groupExistingProductsBySize(trial,{
   baseCode:input.baseCode,baseSizeCm:input.baseSizeCm,sourceCode:x.code,
   sourceSizeCm:x.sizeCm,groupName:input.groupName
  }));
  state.products=trial.products;
  result={baseCode:input.baseCode,grouped:changes.map(x=>x.sourceCode),count:changes.length};
 } else if(action==='archive-product'){
  const row=Number(input.row);
  if(!Number.isSafeInteger(row)||row<1)fail('Producto no válido.');
  const product=state.products.find(p=>p.row===row&&!p.isVariant);
  if(!product)fail('No encontramos el producto principal.',404);
  if(product.archivedAt)fail('Este producto ya fue eliminado del catálogo.',409);
  const group=state.products.filter(p=>p.code===product.code||(p.isVariant&&p.baseCode===product.code));
  const stamp=new Date().toISOString();
  for(const p of group){
   p.activeBeforeArchive=p.active!==false;
   p.active=false;
   p.archivedAt=stamp;
  }
  result={row:product.row,code:product.code,archivedVariants:group.length-1,archivedAt:stamp,
   previousOrders:state.sales.filter(o=>group.some(p=>p.code===o.code)).length};
 } else if(action==='restore-product'){
  const row=Number(input.row);
  if(!Number.isSafeInteger(row)||row<1)fail('Producto no válido.');
  const product=state.products.find(p=>p.row===row&&!p.isVariant);
  if(!product)fail('No encontramos el producto principal.',404);
  if(!product.archivedAt)fail('Este producto no está eliminado.',409);
  const group=state.products.filter(p=>p.code===product.code||(p.isVariant&&p.baseCode===product.code));
  for(const p of group){
   if(!p.archivedAt)continue;
   p.active=p.activeBeforeArchive!==false;
   delete p.activeBeforeArchive;
   delete p.archivedAt;
  }
  result={row:product.row,code:product.code,restored:true};
 } else if(action==='patch-product'){
  const target=state.products.find(x=>x.row===N(input.row));if(!target)fail('Producto no encontrado.',404);
  if(target.archivedAt)fail('Restaura el producto antes de editarlo.',409);
  validateProductCode(target.code,state.products,target.code);
  const merged=newProduct({...state,products:state.products.filter(x=>x.row!==target.row)},{...target,...input,code:target.code},{editingCode:target.code});
  for(const key of ['name','dimensions','price','colors','allowedColors','grams','hours','magnets','extras','imageUrl','imagePublicId','defaultPackaging','fixedSupplies','optionalSupply','personalizationFields','nameRelief'])target[key]=merged[key];
  // Las variantes de colores comparten los materiales fijos del producto
  // principal; sus formularios no permiten editarlos por separado.
  // Las variantes de tamaño se conservan independientes.
  if(!target.isVariant)for(const variant of state.products.filter(p=>p.isVariant&&p.baseCode===target.code&&!p.sizeVariantGroup)){
   variant.defaultPackaging=target.defaultPackaging?structuredClone(target.defaultPackaging):null;
   variant.fixedSupplies=structuredClone(target.fixedSupplies||[]);
  }
  if(target.sizeVariantGroup){
   if(input.sizeCm!==undefined)setGroupedProductSize(state,target,input.sizeCm);
   for(const variant of state.products.filter(p=>p.isVariant&&p.baseCode===target.code&&p.sizeVariantGroup))
    variant.name=target.name+' '+formatSizeCm(variant.sizeCm);
  }
  result={row:target.row};
 } else if(action==='category'){
  const target=state.products.find(x=>x.code===input.code);if(!target)fail('Producto no encontrado.',404);
  const category=normalizeCategory(input.category)||'Sin categoría';
  for(const p of state.products)if((p.baseCode||p.code)===(target.baseCode||target.code))p.category=category;
  state.catalogCategories=[...new Set([...DEFAULT_CATEGORIES,...state.products.map(x=>x.category).filter(x=>x!=='Sin categoría')])];
  result={code:input.code,category};
 } else if(action==='variant'){
  const base=state.products.find(x=>x.code===input.baseCode&&!x.isVariant);if(!base)fail('Producto base no encontrado.',404);
  if(base.active===false||base.archivedAt)fail('Restaura el producto antes de editar sus variantes.',409);
  let target=input.code?state.products.find(x=>x.code===input.code):null;
  if(target?.archivedAt)fail('La variante fue eliminada del catálogo. Restaura primero el producto.',409);
  if(target&&(!target.isVariant||target.baseCode!==base.code))fail('La variante no pertenece a este producto.',409);
  if(base.sizeVariantGroup&&target&&!target.sizeVariantGroup)
   fail('La variante no es un tamaño de este producto.',409);
  const code=target?.code||String(base.code).replace(/[^A-Za-z0-9_-]/g,'').slice(0,30)+'-V'+String(state.products.filter(x=>x.baseCode===base.code).length+1).padStart(2,'0');
  const requestedSize=base.sizeVariantGroup?(input.sizeCm??target?.sizeCm):null;
  const label=base.sizeVariantGroup?'Tamaño':String(input.label||'Variante');
  if(!target){
   target=newProduct(state,{...base,...input,name:base.name+' · '+label,code,
    dimensions:input.dimensions||base.dimensions,magnets:base.magnets,extras:base.extras});
   state.products.push(target);
  }else{
   const replacement=newProduct({...state,products:state.products.filter(p=>p.code!==target.code)},
    {...target,...input,code},{editingCode:target.code});
   for(const key of ['colors','grams','price','hours','dimensions','unitCost'])if(key in replacement)target[key]=replacement[key];
  }
  Object.assign(target,{baseCode:base.code,isVariant:true,
   variantLabel:label,variantMode:input.mode==='FIJA'?'FIJA':'LIBRE',active:input.active!==false,category:base.category});
  if(base.sizeVariantGroup){
   target.sizeVariantGroup=true;
   setGroupedProductSize(state,target,requestedSize);
  }
  result={code,baseCode:base.code};
 } else if(action==='create-order'){
  // El pago se registra después de crear el pedido, para que quede como cualquier otro cobro (caja y saldo correctos).
  const wantPay=String(input.payment||'Pendiente');
  if(!['Pendiente','Abono','Pagado'].includes(wantPay))fail('Estado de pago inválido.');
  const payNote=String(input.paymentNote||'').trim().slice(0,120);
  const payAmountInput=input.paidAmount;
  input={...input,payment:'Pendiente'};
  // Se valida antes de crear nada, para que un abono inválido no deje el pedido a medias.
  let payAmount=0;
  const checkPay=gross=>{
   if(wantPay==='Pendiente')return;
   payAmount=wantPay==='Pagado'?N(gross):numeric(payAmountInput,'monto del abono');
   if(payAmount<=0||payAmount>N(gross)+.01)fail('El abono debe ser mayor que 0 y no puede superar el total del pedido ('+N(gross)+').');
   if(wantPay==='Abono'&&payAmount>=N(gross)-.01)fail('El abono cubre todo el pedido: elige «Pagó todo».');
  };
  if(Array.isArray(input.items)){
   const {sale,packaging,snapshots}=validateMultiOrder(state,input,data);
   checkPay(sale.gross);
   state.sales.unshift(sale);
   applyFinancial(state,sale,1);
   if(packaging.length)assignOrderPackaging(state,sale.row,packaging);
   data.lockedCosts||={};
   data.lockedCosts[sale.row]={cost:money(sale.cost+sale.packagingCost),
    createdAt:new Date().toISOString(),totalPrice:sale.gross,quantity:sale.quantity,
    items:snapshots,electricity:{averageWatts:data.energy.averageWatts,tariff:tariffFor(data,dateChile())}};
   result={row:sale.row,items:sale.items.length,gross:sale.gross};
  }else{
   const {sale,quote:q}=validateOrder(state,input,data);
   checkPay(sale.gross);
   if(!sale.client)fail('Ingresa el nombre del cliente.');
   if(sale.status==='Cancelado')fail('No se puede crear un pedido directamente como cancelado.');
   state.sales.unshift(sale);applyFinancial(state,sale,1);
   if(q.packaging.length)assignOrderPackaging(state,sale.row,q.packaging.map(p=>({code:p.code,quantity:p.quantity})));
   data.lockedCosts||={};
   data.lockedCosts[sale.row]={cost:sale.cost+sale.packagingCost,createdAt:new Date().toISOString(),unitPrice:sale.price,quantity:sale.quantity,
    electricity:{averageWatts:data.energy.averageWatts,tariff:tariffFor(data,dateChile()),hoursPerUnit:state.products.find(p=>p.code===sale.code).hours}};
   result={row:sale.row};
  }
  // La receta utilizada queda fija junto con los costos del pedido.
  const createdOrder=state.sales.find(x=>Number(x.row)===Number(result.row));
  const snapshots=orderRecipeSnapshots(createdOrder,data.recipeVersions||{},state.products);
  createdOrder.recipeSnapshots=snapshots;
  data.lockedCosts[result.row].recipeSnapshots=structuredClone(snapshots);
  if(wantPay!=='Pendiente'){
   applyDatabaseActionCore(data,'extras',{type:'payment',orderRow:createdOrder.row,amount:payAmount,date:input.date||dateChile(),note:payNote||'Pago al crear el pedido'});
   result.paid=payAmount;
  }
 } else if(action==='group-orders'){
  result=groupOrders(state,input);
 } else if(action==='ungroup-orders'){
  result=ungroupOrders(state,input);
 } else if(action==='edit-order-contents'){
  result=editOrderContents(data,input);
 } else if(action==='patch-order-pricing'){
  const order=state.sales.find(x=>x.row===N(input.row));
  if(!order)fail('Pedido no encontrado.',404);
  const before=structuredClone(order);
  result=changeOrderPricing(state,order,input);
  applyFinancial(state,before,-1);
  applyFinancial(state,order,1);
 } else if(action==='patch-order'){
  const order=state.sales.find(x=>x.row===N(input.row));if(!order)fail('Pedido no encontrado.',404);
  if(input.status!==undefined){const allowed=['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado','Cancelado'];if(!allowed.includes(input.status))fail('Estado de pedido inválido.');
   if(order.status==='Cancelado'&&input.status!=='Cancelado')fail('No se puede reabrir un pedido cancelado automáticamente.',409);
   if(order.status!=='Cancelado'&&input.status==='Cancelado')applyFinancial(state,order,-1);
   order.status=input.status;}
  if(input.payment!==undefined){if(!['Pendiente','Abono','Pagado'].includes(input.payment))fail('Estado de pago inválido.');order.payment=input.payment;}
  if(input.titheDone!==undefined)order.titheDone=Boolean(input.titheDone);
  if(input.detail!==undefined){
   if(typeof input.detail!=='string'||input.detail.length>3000)fail('Las observaciones deben tener un máximo de 3.000 caracteres.');
   order.detail=input.detail.trim();
  }
  result={row:order.row};
  } else if(action==='patch-filament'){
   const oldName=String(input.color||'').trim();
   const item=inStock(state,oldName);
   if(!item)fail('Filamento no registrado.',404);
   const newName=String(input.newName??oldName).trim().replace(/\s+/g,' ');
   if(!newName||newName.length>75)fail('El nombre debe tener entre 1 y 75 caracteres.');
   if(state.inventory.some(x=>x!==item&&x.color.localeCompare(newName,'es',{sensitivity:'base'})===0))
    fail('Ya existe un filamento con ese nombre. Elige otro para evitar mezclar existencias.',409);
   if(!validFilamentHex(input.colorHex))fail('Selecciona un tono hexadecimal válido.');
   const finish=String(input.finish||'normal'),tonePalette=String(input.tonePalette||'basicos');
   if(!validFilamentFinish(finish))fail('Acabado de filamento inválido.');
   if(!validFilamentPalette(tonePalette))fail('Paleta de tonos inválida.');
   if(oldName!==newName)renameFilamentLinks(data,oldName,newName);
   item.colorHex=input.colorHex.toLowerCase();
   item.finish=finish;item.tonePalette=tonePalette;
   result={color:newName,previousColor:oldName,colorHex:item.colorHex,finish,tonePalette,renamed:oldName!==newName};
 } else if(action==='set-filament-color'){
  const color=String(input.color||'').trim();
  const item=inStock(state,color);
  if(!item)fail('Filamento no registrado.',404);
  if(!validFilamentHex(input.colorHex))fail('Selecciona un tono de color válido.');
  item.colorHex=input.colorHex.toLowerCase();
  result={color:item.color,colorHex:item.colorHex};
 } else if(action==='create-purchase'){
  const row=uniqRows(state.purchases),category=String(input.category||'');
  if(!['Filamento','Insumos','Equipo','Herramientas','Otros'].includes(category))fail('Categoría de compra inválida.');
  const quantity=numeric(input.rolls,'cantidad');const total=numeric(input.total,'importe');
  const grams=category==='Filamento'?quantity*numeric(input.gramsPerRoll,'gramos por rollo'):0;
  if(category==='Filamento'){
   const color=String(input.color||'').trim();
   if(input.finish!==undefined&&!validFilamentFinish(input.finish))fail('Acabado de filamento inválido.');
   if(input.tonePalette!==undefined&&!validFilamentPalette(input.tonePalette))fail('Paleta de tonos inválida.');
   if(!color||color.length>75)fail('Escribe el nombre del color del filamento.');
   if(input.colorHex!==undefined&&input.colorHex!==''&&!validFilamentHex(input.colorHex))
    fail('Selecciona un tono de color válido.');
   const current=inStock(state,color);
   if(!current){
    state.inventory.push({row:state.inventory.length+3,color,initial:0,costPerGram:total/grams,
     minimum:200,...(input.colorHex?{colorHex:input.colorHex.toLowerCase()}:{})
     ,finish:input.finish||'normal',tonePalette:input.tonePalette||'basicos'});
    data.inventoryCostOpening||={};
    data.inventoryCostOpening[color]={grams:0,clpPerGram:0};
   }else{
    if(input.colorHex)current.colorHex=input.colorHex.toLowerCase();
    if(input.finish!==undefined)current.finish=input.finish;
    if(input.tonePalette!==undefined)current.tonePalette=input.tonePalette;
   }
   input={...input,color};
  }
  const surcharge=input.surcharge===undefined||input.surcharge===''?0:numeric(input.surcharge,'recargo',true);
  let plan;
  try{plan=installmentPlan({total,surcharge,quotas:input.quotas||0,firstQuota:input.firstQuota,date:isoDate(input.date)||dateChile()})}
  catch(e){fail(e.message)}
  const purchase={...input,row,category,origin:'postgres',received:!!input.received,rolls:quantity,total,surcharge,quotas:plan.length,grams,pricePerGram:grams?total/grams:0,paidQuotas:0,quotaBalance:money(total+surcharge)};
  state.purchases.unshift(purchase);result={row};
  applyInstallments(state,purchase,plan,Boolean(input.quotaExpense));
} else if(action==='create-purchase-batch'){
  // Una compra con varios colores de filamento (misma factura, proveedor y forma de pago).
  const lines=Array.isArray(input.lines)?input.lines:[];
  if(lines.length<2||lines.length>12)fail('Agrega entre 2 y 12 colores a la compra.');
  const colors=lines.map(l=>String(l.color||'').trim().toLocaleLowerCase('es-CL'));
  if(colors.some(c=>!c))fail('Escribe el color de cada línea.');
  if(new Set(colors).size!==colors.length)fail('Hay un color repetido. Suma sus rollos en una sola línea.');
  const totals=lines.map(l=>numeric(l.total,'importe de '+l.color)),sum=totals.reduce((a,b)=>a+b,0);
  const surcharge=input.surcharge===undefined||input.surcharge===''?0:numeric(input.surcharge,'recargo',true);
  const trial=structuredClone(data),group=randomUUID(),rows=[];let usedSurcharge=0;
  lines.forEach((l,i)=>{
   const part=i===lines.length-1?money(surcharge-usedSurcharge):money(surcharge*totals[i]/sum);usedSurcharge+=part;
   const out=applyDatabaseActionCore(trial,'create-purchase',{...input,lines:undefined,category:'Filamento',
    color:l.color,rolls:l.rolls,gramsPerRoll:l.gramsPerRoll,total:l.total,surcharge:part,purchaseGroup:group,
    colorHex:l.colorHex||undefined,finish:l.finish||undefined,tonePalette:l.tonePalette||undefined,
    description:[input.description,l.color].filter(Boolean).join(' · ')});
   rows.push(out.row);
  });
  Object.assign(state,trial.state);for(const k of Object.keys(trial))if(k!=='state')data[k]=trial[k];
  result={rows,count:rows.length,total:money(sum),group};
 } else if(action==='patch-purchase'){
  const x=state.purchases.find(x=>x.row===N(input.row));if(!x)fail('Compra no encontrada.',404);
  if(input.received!==undefined){x.received=Boolean(input.received);syncLinkedPurchaseReception(state,x);}
  if(input.paidQuotas!==undefined){x.paidQuotas=numeric(input.paidQuotas,'cuotas pagadas',true);if(x.paidQuotas>N(x.quotas))fail('Cuotas pagadas excedidas.');x.quotaBalance=money((N(x.total)+N(x.surcharge))*(1-x.paidQuotas/(N(x.quotas)||1)));}
  result={row:x.row};
 } else if(action==='link-package-purchase'){
  result=linkPurchaseToPackaging(state,input);
 } else if(action==='waste'){
  const color=String(input.color||'');if(!inStock(state,color))fail('Filamento no registrado.');
  const grams=numeric(input.grams,'gramos utilizados'),cost=money(grams*N(inStock(state,color).costPerGram));
  const waste={row:uniqRows(state.wasteLogs),date:displayDate(input.date||dateChile()),color,reason:String(input.reason||'Prueba'),grams,notes:String(input.notes||''),cost};
  state.wasteLogs.unshift(waste);const m=monthRecord(state,waste.date);m.waste=money(N(m.waste)+cost);m.profit=money(N(m.profit)-cost);summary(m,state);result={row:waste.row};
 } else if(action==='package-item'){
  const name=String(input.name||'').trim();if(!name)fail('Escribe el nombre del material.');
  const kind=String(input.kind||'empaque');if(!['empaque','insumo'].includes(kind))fail('Tipo de material inválido.');
  const comparable=x=>String(x||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-CL');
  if(state.packaging.items.some(x=>x.active!==false&&(x.kind||'empaque')===kind&&comparable(x.name)===comparable(name)))
   fail('Ya existe un '+(kind==='empaque'?'empaque':'insumo')+' con ese nombre. Selecciónalo en lugar de registrarlo de nuevo.',409);
  const next=1+Math.max(0,...state.packaging.items.map(x=>Number(/^PKG-(\d+)$/.exec(x.code)?.[1])||0));
  const code='PKG-'+String(next).padStart(3,'0');
  const item={code,name,kind,minimum:N(input.minimum),initial:numeric(input.initial,'stock inicial',true),initialUnitCost:numeric(input.initialUnitCost,'costo inicial',true),active:true};
  if(item.initial>0 && item.initialUnitCost<=0)fail('Indica el costo por unidad del stock inicial.');
  state.packaging.items.push(item);result={code};
 } else if(action==='package-item-kind'){
  const item=state.packaging.items.find(x=>x.code===String(input.code||''));
  if(!item)fail('Material no encontrado.',404);
  const next=String(input.kind||'');
  if(!['insumo','empaque'].includes(next))fail('Tipo de material inválido.');
  if(item.kind!==next){
   if(state.products.some(p=>p.defaultPackaging?.code===item.code||p.optionalSupply?.code===item.code||(p.fixedSupplies||[]).some(line=>line.code===item.code))
     || state.sales.some(order=>(order.packaging||[]).some(line=>line.code===item.code&&N(line.quantity)>0)))
     fail('No se puede cambiar el tipo: este material está asociado a productos o pedidos.',409);
   item.kind=next;
  }
  result={code:item.code,kind:item.kind};
 } else if(action==='package-purchase'){
  const item=state.packaging.items.find(x=>x.code===input.code);if(!item)fail('Empaque no registrado.');
  const count=numeric(input.quantity,'cantidad'),total=numeric(input.total,'total');
  const purchase={id:randomUUID(),code:item.code,name:item.name,date:displayDate(input.date||dateChile()),quantity:count,total,unitCost:total/count,received:!!input.received,supplier:String(input.supplier||''),note:String(input.note||'')};
  state.packaging.purchases.unshift(purchase);result=purchase;
 } else if(action==='package-receive'){
  const purchase=state.packaging.purchases.find(x=>x.id===input.id);if(!purchase)fail('Compra de empaque no encontrada.',404);
  purchase.received=true;result=purchase;
 } else if(action==='package-order'){
  const old=state.sales.find(x=>N(x.row)===N(input.row));
  if(!old)fail('Pedido no encontrado.',404);
  const supplies=(old.packaging||[]).filter(p=>
   state.packaging.items.find(x=>x.code===p.code)?.kind==='insumo');
  result=assignOrderPackaging(state,N(input.row),[...(input.lines||[]),...supplies]);
 } else if(action==='settings'){
  updatedGoal(state,input,data);
  if(input.monthIndex!==undefined){const m=state.months[N(input.monthIndex)];if(!m)fail('Mes inválido.');
    if(input.expenses!==undefined)m.expenses=numeric(input.expenses,'gastos',true);
    if(input.saved!==undefined)m.saved=numeric(input.saved,'ahorro',true);}
 } else if(action==='extras'){
  const type=String(input.type||''),date=String(input.date||dateChile()),month=monthKey(date);
  const x={type,id:randomUUID(),date,month,amount:0,data:{}};
  if(type==='payment'){
   const order=state.sales.find(o=>o.row===N(input.orderRow)&&o.status!=='Cancelado');if(!order)fail('Pedido no disponible.',404);
   if(order.balance===null)fail('Debes conciliar el abono antiguo antes de cobrar más.',409);
   x.amount=numeric(input.amount,'pago');if(x.amount>N(order.balance)+.01)fail('El pago excede el saldo pendiente.');
   x.data={orderRow:order.row,note:String(input.note||'')};
   state.extras.payments.push(x);order.paidAmount=money(N(order.paidAmount)+x.amount);order.balance=Math.max(0,money(N(order.gross)-order.paidAmount));order.payment=order.balance<.01?'Pagado':'Abono';
   state.extras.cashByMonth||={};state.extras.cashByMonth[month]=money(N(state.extras.cashByMonth[month])+x.amount);
  } else if(type==='saving'){
   const amount=numeric(input.amount,'ahorro');const kind=String(input.kind||'Depósito');
   if(!['Retiro','Depósito'].includes(kind))fail('Movimiento de ahorro inválido.');
   if(kind==='Retiro'&&amount>N(state.goal.actualSaved)+.01)fail('No hay fondos suficientes.');
   x.amount=kind==='Retiro'?-amount:amount;x.data={kind,note:String(input.note||'')};
   state.extras.savings.push(x);const m=monthRecord(state,date);m.saved=money(N(m.saved)+x.amount);
  } else if(type==='expense'){
   x.amount=numeric(input.amount,'gasto');
   const category=BUSINESS_EXPENSE_CATEGORIES.includes(input.category)?input.category:'Otros';
   x.data={note:String(input.note||'').trim().slice(0,120)||category,category};
   state.extras.expenses.push(x);const m=monthRecord(state,date);m.expenses=money(N(m.expenses)+x.amount);m.profit=money(N(m.profit)-x.amount);summary(m,state);
   if(input.recurring){
    // Gasto fijo: queda anotado para recordarte registrarlo cada mes (no se crea nada por su cuenta).
    state.extras.recurringExpenses||=[];
    const tpl={id:randomUUID(),note:x.data.note,category,amount:x.amount,startMonth:month,lastMonth:month,active:true};
    state.extras.recurringExpenses.push(tpl);x.data.recurringId=tpl.id;
   }
  } else if(type==='recurring-register'){
   const tpl=(state.extras.recurringExpenses||[]).find(t=>t.id===input.id&&t.active!==false);if(!tpl)fail('Ese gasto fijo ya no existe.',404);
   if(String(tpl.lastMonth||'')>=month)fail('Este gasto fijo ya está registrado en ese mes.',409);
   const amount=input.amount===undefined||input.amount===''?tpl.amount:numeric(input.amount,'gasto');
   const out=applyDatabaseActionCore(data,'extras',{type:'expense',amount,date,note:tpl.note,category:tpl.category});
   tpl.lastMonth=month;tpl.amount=amount;x.id=out.id;x.amount=out.amount;x.data={...out.data,recurringId:tpl.id};
  } else if(type==='recurring-stop'){
   const tpl=(state.extras.recurringExpenses||[]).find(t=>t.id===input.id);if(!tpl)fail('Ese gasto fijo ya no existe.',404);
   tpl.active=false;x.id=tpl.id;
  } else if(type==='order'){
   const order=state.sales.find(o=>o.row===N(input.orderRow));if(!order)fail('Pedido no encontrado.',404);
   order.phone=String(input.phone||'');order.delivery=input.delivery?displayDate(input.delivery):'';x.id=String(order.row);x.data={phone:order.phone,delivery:order.delivery};
  } else if(type==='threshold'){
   const item=inStock(state,input.color);if(!item)fail('Color no encontrado.');
   item.minimum=numeric(input.grams,'stock mínimo',true);x.id=item.color;x.data={grams:item.minimum};
  } else fail('Movimiento desconocido.');
  result=x;
 } else if(action==='upload-image'){
  const target=state.products.find(x=>x.code===input.code);if(!target)fail('Producto no encontrado.');
  target.imageUrl=String(input.imageUrl||'');target.imagePublicId=String(input.imagePublicId||'');result={code:target.code};
 } else fail('Acción desconocida.',404);
 rebuildStock(state,data);rebuildPackaging(state);recomputeGoal(state,data);
 if(action==='patch-purchase'&&input.received===false&&state.purchases.find(x=>x.row===N(input.row))?.packagingLink
    &&state.packaging.items.some(item=>item.available<0))
  fail('No puedes quitar recepción: hay empaques reservados o utilizados. Revisa las asignaciones.',409);
 if(watchingRecipes){
  data.recipeVersions=recordRecipeVersions(data.recipeVersions||{},state.products||[]);
  if(action==='edit-order-contents'){
   const edited=state.sales.find(o=>Number(o.row)===Number(input.row));
   if(edited){
    const previous=edited.recipeSnapshots||[];
    edited.recipeSnapshots=orderRecipeSnapshots(edited,data.recipeVersions,state.products,previous);
    if(data.lockedCosts?.[edited.row])data.lockedCosts[edited.row].recipeSnapshots=structuredClone(edited.recipeSnapshots);
   }
  }
 }
 return result;
}
export function currentQuote(data,payload){
 if(!priced(data))fail('Configura potencia promedio y tarifa $/kWh en Configuración antes de cotizar.',409);
 const state=projectDatabaseState(data);
 const product=state.products.find(p=>p.code===payload.code);
 if(!product)fail('Producto no encontrado.',404);
 const explicit=Array.isArray(payload.packaging)?payload.packaging.filter(p=>p.code&&N(p.quantity)>0):[];
 const defaultLines=product.defaultPackaging?.code?[{
  code:product.defaultPackaging.code,quantity:N(product.defaultPackaging.quantityPerUnit)*N(payload.quantity)
 }]:[];
 const fixedLines=(product.fixedSupplies||[]).filter(x=>x.code).map(line=>({
  code:line.code,quantity:N(line.quantityPerUnit)*N(payload.quantity)
 }));
 // Un empaque explícito sustituye solo al empaque predeterminado, no a los
 // insumos fijos de la receta (papel, imanes, micas, adhesivos, etc.).
 const packaging=[...(explicit.length?explicit:defaultLines),...fixedLines];
 if(new Set(packaging.map(x=>x.code)).size!==packaging.length)
  fail('No repitas el mismo material como empaque e insumo fijo.');
 // El cotizador suma el empaque aparte: se resta del costo visual para no contarlo dos veces.
 for(const p of state.products)p.unitCost=costWithoutRecipeMaterials(p);
 const response=quote(state,{...payload,packaging});
 return {...response,pricing:priceGuidance(response,{targetMargin:payload.targetMargin??.35})};
}
