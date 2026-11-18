// Fase 2: inteligencia de taller, reposición y caja.
// Solo funciones puras: nunca descontar stock ni modificar pagos al calcular proyecciones.
const N=x=>Number.isFinite(Number(x))?Number(x):0;
const round=x=>Math.round((N(x)+Number.EPSILON)*100)/100;
export const isoDay=value=>{
 const x=String(value||'').slice(0,10);
 if(/^\d{4}-\d{2}-\d{2}$/.test(x))return x;
 if(/^\d{2}\/\d{2}\/\d{4}$/.test(x))return x.slice(6)+'-'+x.slice(3,5)+'-'+x.slice(0,2);
 return '';
};
const validDay=v=>{const s=isoDay(v);if(!s)return null;const d=new Date(s+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?d:null};
const plusDays=(day,days)=>{const d=new Date(day.getTime());d.setUTCDate(d.getUTCDate()+days);return d};
const asDay=d=>d.toISOString().slice(0,10);
const cmp=(a,b)=>a.getTime()-b.getTime();
const positive=x=>Number.isFinite(Number(x))&&Number(x)>0;
const activeOrder=o=>o&&o.status!=='Cancelado';

/** Guardar únicamente datos físicos de la receta, no precios de venta. */
export function recipePhysicalSnapshot(product={}){
 return {
  code:String(product.code||''),
  colors:(product.colors||[]).filter(x=>x?.color&&positive(x.grams)).map(x=>({color:String(x.color),grams:N(x.grams)})),
  hours:N(product.hours),
  defaultPackaging:product.defaultPackaging?.code?{code:String(product.defaultPackaging.code),quantityPerUnit:N(product.defaultPackaging.quantityPerUnit)}:null,
  fixedSupplies:(product.fixedSupplies||[]).filter(x=>x?.code).map(x=>({code:String(x.code),quantityPerUnit:N(x.quantityPerUnit)})),
  optionalSupply:product.optionalSupply?.code?{code:String(product.optionalSupply.code),unitsPerSelection:N(product.optionalSupply.unitsPerSelection)}:null
 };
}
export const recipeFingerprint=product=>JSON.stringify(recipePhysicalSnapshot(product));
/** Historial append-only; las versiones antiguas no se reescriben al editar un producto. */
export function recordRecipeVersions(history={},products=[],at=new Date().toISOString()){
 const next={...history};
 for(const product of products){
  if(!product?.code||product.isBase)continue;
  const previous=Array.isArray(next[product.code])?next[product.code]:[];
  const recipe=recipePhysicalSnapshot(product),fingerprint=JSON.stringify(recipe);
  if(previous.length&&previous[previous.length-1].fingerprint===fingerprint)continue;
  next[product.code]=[...previous,{
   version:previous.length?previous[previous.length-1].version+1:1,
   at,source:previous.length?'recipe-updated':'first-observed',
   fingerprint,recipe
  }];
 }
 return next;
}
export function orderRecipeSnapshots(order={},history={},products=[],prior=[]){
 const lines=Array.isArray(order.items)&&order.items.length?order.items:[order];
 return lines.map((item,index)=>{
  const entries=history[item.code]||[];
  const latest=entries[entries.length-1];
  // Si una línea conserva el mismo SKU, no se le asigna una versión nueva por
  // editar solo la cantidad o el precio del pedido.
  const original=prior.find(x=>x.code===item.code&&x.line===index)||prior.find(x=>x.code===item.code);
  const product=products.find(x=>x.code===item.code);
  return {
   line:index,code:item.code,version:original?.version??latest?.version??null,
   recipe:original?.recipe?structuredClone(original.recipe):latest?structuredClone(latest.recipe):product?recipePhysicalSnapshot(product):null,
   // Guardamos el color realmente elegido, que puede ser distinto del color de la receta.
   chosenColors:structuredClone(item.colors||[]),
   quantity:N(item.quantity)
  };
 });
}
export function productionTicket(order,lockedCost=null,observations=[]){
 const entries=Array.isArray(order.items)&&order.items.length?order.items:[order];
 const estimatedHours=entries.reduce((sum,line)=>{
  const hours=N(line.hours);return sum+(hours>0?hours:N(line.quantity)*N(lockedCost?.electricity?.hoursPerUnit));
 },0);
 const estimateGrams=N(order.totalGrams)||(order.colors||[]).reduce((sum,c)=>sum+N(c.grams),0);
 const entriesForOrder=(observations||[]).filter(x=>Number(x.orderRow)===Number(order.row));
 const hours=round(entriesForOrder.reduce((sum,x)=>sum+N(x.actualHours),0));
 const grams=round(entriesForOrder.reduce((sum,x)=>sum+N(x.actualGrams),0));
 const failures=entriesForOrder.reduce((sum,x)=>sum+N(x.failedUnits),0);
 const allCosts=entriesForOrder.length>0&&entriesForOrder.every(x=>x.actualCost!==null&&Number.isFinite(Number(x.actualCost)));
 const actualCost=allCosts?round(entriesForOrder.reduce((sum,x)=>sum+N(x.actualCost),0)):null;
 const estimatedCost=Number.isFinite(Number(lockedCost?.cost))?round(lockedCost.cost):null;
 return {
  orderRow:Number(order.row),client:order.client,product:order.product,code:order.code,
  status:order.status,delivery:order.delivery||'',quantity:N(order.quantity),
  estimatedHours:round(estimatedHours),estimatedGrams:round(estimateGrams),
  estimatedCost,actualHours:hours,actualGrams:grams,failedUnits:failures,actualCost,
  hoursVariance:estimatedHours>0?round(hours-estimatedHours):null,
  gramsVariance:estimateGrams>0?round(grams-estimateGrams):null,
  costVariance:actualCost!==null&&estimatedCost!==null?round(actualCost-estimatedCost):null,
  observations:entriesForOrder
 };
}
/**
 * La bandeja operativa muestra solo pendientes, no un archivo infinito.
 * Confirmar según ficha cierra ese trabajo, salvo que una edición posterior
 * modifique los gramos/horas previstos. No elimina jamás las observaciones.
 * Las sesiones manuales que coinciden con los totales y no tienen fallas
 * también pueden cerrarse sin exigir una segunda confirmación.
 */
export function productionReviewStatus(ticket={}){
 const records=Array.isArray(ticket.observations)?ticket.observations:[];
 const expectedHours=N(ticket.estimatedHours),expectedGrams=N(ticket.estimatedGrams);
 const sameHours=expectedHours>0&&Math.abs(N(ticket.actualHours)-expectedHours)<.011;
 const sameGrams=expectedGrams>0&&Math.abs(N(ticket.actualGrams)-expectedGrams)<.051;
 const noFailures=N(ticket.failedUnits)===0;
 const plan=records.length===1&&records[0].source==='slicer-confirmed';
 // Una confirmación antigua pierde vigencia si se modifica la ficha del pedido.
 const planUnchanged=plan&&
  Math.abs(N(records[0].estimatedHoursAtConfirmation)-expectedHours)<.011&&
  Math.abs(N(records[0].estimatedGramsAtConfirmation)-expectedGrams)<.051;
 const completed=records.length>0&&noFailures&&sameHours&&sameGrams&&
   (!plan||planUnchanged);
 const stalePlan=plan&&!planUnchanged;
 return {completed,stalePlan,hasRecords:records.length>0};
}
export function productionReviewQueues(tickets=[]){
 const pending=[],history=[];
 for(const ticket of tickets){
  if(!ticket||ticket.status==='Cancelado')continue;
  const review=productionReviewStatus(ticket);
  const entry={...ticket,review};
  if(review.completed){
   history.push(entry);
  }else if(['Por hacer','Imprimiendo','Impreso','Por entregar'].includes(ticket.status)){
   pending.push(entry);
  }else if(review.hasRecords){
   // Pedidos entregados no vuelven a una cola operativa; sus registros se guardan.
   history.push(entry);
  }
 }
 return {pending,history};
}

export function productionTickets(state={},lockedCosts={},observations=[]){
 return (state.sales||[]).filter(activeOrder).map(o=>productionTicket(o,lockedCosts[o.row],observations));
}
const normalizeWindow=(today,days)=>{
 const end=validDay(today)||validDay(new Date().toISOString().slice(0,10));
 const start=plusDays(end,-days);
 return {start,end};
};
const recentCompleted=(sales=[],today,days=60)=>{
 const {start,end}=normalizeWindow(today,days);
 return sales.filter(o=>o.status==='Entregado').filter(o=>{
  const date=validDay(o.date);
  return date&&cmp(date,start)>=0&&cmp(date,end)<=0;
 });
};
/**
 * Sugerencias, no compras reales. Disponibilidad ya contempla reservas;
 * solo ventas ENTREGADAS alimentan el consumo histórico.
 */
export function suggestReplenishment(state={},{
 today=new Date().toISOString().slice(0,10),historyDays=60,leadDays=14,coverDays=30
}={}){
 const days=Math.max(7,Math.min(365,Math.round(N(historyDays)||60)));
 const lead=Math.max(1,Math.min(180,Math.round(N(leadDays)||14)));
 const cover=Math.max(1,Math.min(180,Math.round(N(coverDays)||30)));
 const completed=recentCompleted(state.sales||[],today,days);
 const usage=new Map();
 for(const sale of completed){
  for(const c of sale.colors||[])if(c.color){
   const key='filamento:'+c.color;usage.set(key,N(usage.get(key))+N(c.grams));
  }
  for(const item of sale.packaging||[])if(item.code){
   const key='material:'+item.code;usage.set(key,N(usage.get(key))+N(item.quantity));
  }
 }
 const rows=[
  ...(state.inventory||[]).map(x=>({type:'Filamento',key:'filamento:'+x.color,name:x.color,unit:'g',
   available:N(x.available),minimum:N(x.minimum)})),
  ...(state.packaging?.items||[]).filter(x=>x.active!==false).map(x=>({type:x.kind==='insumo'?'Insumo':'Empaque',
   key:'material:'+x.code,name:x.name,unit:'un.',available:N(x.available),minimum:N(x.minimum)}))
 ];
 return rows.map(x=>{
  const consumed=N(usage.get(x.key)),daily=consumed/days;
  const target=daily>0?daily*(lead+cover)+x.minimum:x.minimum;
  const suggested=daily>0?Math.max(0,Math.ceil(target-x.available)):Math.max(0,Math.ceil(x.minimum-x.available));
  const daysLeft=daily>0?Math.max(0,Math.floor(x.available/daily)):null;
  return {...x,consumed:round(consumed),daily:round(daily),daysLeft,
   suggested,critical:x.available<x.minimum||(daysLeft!==null&&daysLeft<=lead),
   evidence:consumed>0?'Ventas entregadas · últimos '+days+' días':'Sin historial de consumo suficiente',
   leadDays:lead,coverDays:cover};
 }).filter(x=>x.critical||x.suggested>0)
  .sort((a,b)=>Number(b.critical)-Number(a.critical)||(a.daysLeft??Infinity)-(b.daysLeft??Infinity)||b.suggested-a.suggested);
}
/**
 * Caja en CLP: solo saldos por cobrar de pedidos con fecha de entrega FUTURA.
 * Se aplica una tasa de cobro manual como escenario, no como dinero garantizado.
 * Los pagos recibidos no se vuelven a contar; cuentas por pagar sin calendario no se inventan.
 */
export function forecastCash13Weeks(state={},{
 today=new Date().toISOString().slice(0,10),
 openingCash=0,weeklyOutflow=0,collectionRate=70
}={}){
 const start=validDay(today)||validDay(new Date().toISOString().slice(0,10));
 const opening=N(openingCash),outflow=Math.max(0,N(weeklyOutflow));
 const fraction=Math.max(0,Math.min(100,N(collectionRate)))/100;
 const due=new Map();
 let undated=0,overdue=0;
 for(const o of state.sales||[]){
  if(!activeOrder(o))continue;
  const unpaid=Math.max(0,N(o.balance));
  if(!unpaid)continue;
  const date=validDay(o.delivery);
  if(!date){undated+=unpaid;continue;}
  const diff=Math.round((date-start)/86400000);
  if(diff<0){overdue+=unpaid;continue;}
  const week=Math.floor(diff/7);
  if(week>=13){undated+=unpaid;continue;}
  due.set(week,N(due.get(week))+unpaid);
 }
 let balance=opening;
 const weeks=Array.from({length:13},(_,index)=>{
  const from=plusDays(start,index*7),to=plusDays(from,6);
  const receivables=round(N(due.get(index)));
  const inflow=round(receivables*fraction);
  balance=round(balance+inflow-outflow);
  return {week:index+1,from:asDay(from),to:asDay(to),receivables,
   inflow,outflow:round(outflow),balance};
 });
 return {weeks,openingCash:round(opening),collectionRate:fraction,
  undatedReceivables:round(undated),overdueReceivables:round(overdue),
  knownReceivables:round([...due.values()].reduce((sum,v)=>sum+v,0)),
  projectedEnd:balance,incomplete:true,
  notice:'Simulación con cobros supuestos y salidas semanales ingresadas. No incluye cuotas, impuestos, nómina ni compras futuras sin fechas verificadas.'};
}
