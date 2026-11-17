// CFO: datos observados separados de supuestos. No muta pedidos, materiales ni precios.
import {buildSalesAnalytics} from './sales-analytics.js';
const num=x=>Number.isFinite(Number(x))?Number(x):0;
const known=x=>x!==undefined&&x!==null&&x!==''&&Number.isFinite(Number(x));
const rnd=x=>Math.round((x+Number.EPSILON)*100)/100;
const dateOf=value=>{
 const s=String(value||'');const iso=/^(\d{4})-(\d{2})-(\d{2})/.exec(s),cl=/^(\d{2})\/(\d{2})\/(\d{4})/.exec(s);
 if(!iso&&!cl)return null;const [y,m,d]=iso?[+iso[1],+iso[2],+iso[3]]:[+cl[3],+cl[2],+cl[1]];
 const x=new Date(y,m-1,d);return x.getFullYear()===y&&x.getMonth()+1===m&&x.getDate()===d?x:null;
};
const monthOf=value=>{const d=dateOf(value);return d?String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0'):null};
const normalize=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('es-CL');
export const validOperations=records=>Array.isArray(records)?records.filter(x=>x&&typeof x.code==='string'):[];
export function validateOperation(input,products=[],previous=null){
 const code=String(input.code||'').trim();if(!products.some(p=>p.code===code))throw Error('Elige un producto existente.');
 const d=String(input.date||new Date().toISOString().slice(0,10));if(!dateOf(d)||!/^\d{4}-\d{2}-\d{2}$/.test(d))throw Error('Fecha de producción inválida.');
 const qty=Number(input.quantity),actual=Number(input.actualHours),failed=Number(input.failedUnits),waste=Number(input.wasteGrams),labor=Number(input.laborCost);
 if(!Number.isInteger(qty)||qty<1||qty>100000)throw Error('Cantidad producida no válida.');
 if(!Number.isFinite(actual)||actual<0||actual>100000)throw Error('Horas reales inválidas.');
 if(!Number.isInteger(failed)||failed<0||failed>qty)throw Error('Las unidades fallidas deben estar entre 0 y la cantidad producida.');
 if(!Number.isFinite(waste)||waste<0||waste>1e7)throw Error('Gramos desperdiciados inválidos.');
 if(!Number.isFinite(labor)||labor<0||labor>1e9)throw Error('Costo de mano de obra inválido.');
 const id=previous?.id||String(input.id||'').trim()||'OP-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
 if(!/^[a-zA-Z0-9_-]{1,90}$/.test(id))throw Error('Identificador inválido.');
 return {id,code,date:d,quantity:qty,actualHours:actual,failedUnits:failed,wasteGrams:waste,laborCost:labor,
  note:String(input.note||'').trim().slice(0,250),createdAt:previous?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
}
export function updateOperations(records=[],input,products=[]){
 const list=validOperations(records),previous=list.find(x=>x.id===input.id);
 const entry=validateOperation(input,products,previous);
 return {entry,records:[entry,...list.filter(x=>x.id!==entry.id)].slice(0,2000)};
}
export function deleteOperation(records=[],id){return validOperations(records).filter(x=>x.id!==id)}
export const operationLocalKey='impresionart3d_operations_v1';
export function localOperations(store){
 try{const data=JSON.parse(store.getItem(operationLocalKey)||'[]');return validOperations(data)}
 catch{return []}
}
export function writeOperations(store,list){store.setItem(operationLocalKey,JSON.stringify(validOperations(list)));return list}
export function simulateProduct({price,unitCost,hours,monthlyUnits,priceChangePct=0,volumeChangePct=0,failRatePct=0,laborPerUnit=0,capacityHours=160}={}){
 const safe=x=>Math.max(0,num(x));
 const p=safe(price),c=safe(unitCost),h=safe(hours),sales=safe(monthlyUnits);
 const newPrice=p*(1+Math.max(-99,Math.min(200,num(priceChangePct)))/100);
 const targetUnits=Math.max(0,Math.round(sales*(1+Math.max(-100,Math.min(500,num(volumeChangePct)))/100)));
 const fail=Math.min(.95,Math.max(0,num(failRatePct)/100));
 const expectedPrinted=fail>=1?Infinity:targetUnits/(1-fail);
 const hoursRequired=expectedPrinted*h;
 const capacity=Math.max(0,num(capacityHours));
 const feasibleUnits=h>0?Math.min(targetUnits,Math.floor(capacity*(1-fail)/h)):targetUnits;
 const printed=feasibleUnits/(1-fail);
 const contributionPerSold=newPrice-(c+safe(laborPerUnit))/(1-fail);
 const baselineContribution=(p-c)*sales;
 return {price:rnd(newPrice),units:targetUnits,feasibleUnits,producedUnits:rnd(printed),
  hoursRequired:rnd(hoursRequired),capacityHours:capacity,
  contributionPerUnit:rnd(contributionPerSold),perHour:h>0?rnd(contributionPerSold*(1-fail)/h):null,
  monthlyContribution:rnd(feasibleUnits*contributionPerSold),baselineContribution:rnd(baselineContribution),
  delta:rnd(feasibleUnits*contributionPerSold-baselineContribution),margin:newPrice>0?contributionPerSold/newPrice:null,
  feasible:hoursRequired<=capacity};
}
export function optimizeMix(products=[],capacityHours=160){
 // Fractional-greedy planning heuristic for *independent* single-printer jobs.
 // Never claim globally optimal outcome with unsplittable/multicolor/scheduling constraints.
 const cap=Math.max(0,num(capacityHours));let remaining=cap;
 const ranked=products.filter(x=>num(x.hours)>0&&num(x.contribution)>0&&num(x.demand)>0)
  .map(x=>({...x,perHour:x.contribution/x.hours}))
  .sort((a,b)=>b.perHour-a.perHour);
 const plan=ranked.map(x=>{
  const units=Math.min(Math.max(0,Math.floor(x.demand)),Math.floor((remaining+1e-9)/x.hours));
  remaining=Math.max(0,remaining-units*x.hours);
  return {code:x.code,name:x.name,units,hours:rnd(units*x.hours),contribution:rnd(units*x.contribution),perHour:rnd(x.perHour)};
 }).filter(x=>x.units>0);
 return {plan,usedHours:rnd(cap-remaining),unusedHours:rnd(remaining),
  contribution:rnd(plan.reduce((a,x)=>a+x.contribution,0)),
  assumption:'Estimación orientativa por prioridad de contribución/hora; no considera cambios de color, turnos, fallas ni promesas de entrega.'};
}
export function buildCfoInsights(state,opts={},operations=[]){
 const basic=buildSalesAnalytics(state.sales||[],state.products||[],opts);
 if(basic.error)return {error:basic.error};
 const products=state.products||[],catalog=new Map(products.map(x=>[x.code,x]));
 const rowByCode=new Map(),rowByBase=new Map(basic.rows.map(row=>[row.key,row]));
 const opByCode=new Map();
 for(const op of validOperations(operations)){
  const list=opByCode.get(op.code)||[];list.push(op);opByCode.set(op.code,list);
 }
 const validStatuses=new Set(['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado']);
 const validSales=(state.sales||[]).filter(o=>validStatuses.has(o.status)&&(()=>{
  const d=dateOf(o.date);if(basic.range.from&&(!d||d<basic.range.from))return false;
  if(basic.range.to&&(!d||d>basic.range.to))return false;
  if(opts.status==='paid'&&o.payment!=='Pagado')return false;
  if(opts.status==='delivered'&&o.status!=='Entregado')return false;return true;
 })());
 const monthMap=new Map(),allLines=[];
 for(const o of validSales){
  const month=monthOf(o.date);
  if(month&&!monthMap.has(month))monthMap.set(month,{month,units:0,revenue:0,orders:0});
  if(month)monthMap.get(month).orders++;
  const items=Array.isArray(o.items)&&o.items.length?o.items:[{code:o.code,product:o.product,quantity:o.quantity,subtotal:o.gross,
   hours:o.hours,totalGrams:o.totalGrams,productionCost:o.cost,optionalSupply:null}];
  const subtotal=items.reduce((sum,i)=>sum+num(i.subtotal),0);
  const quantity=items.reduce((sum,i)=>sum+num(i.quantity),0);
  for(const item of items){
   const share=subtotal>0?num(item.subtotal)/subtotal:quantity>0?num(item.quantity)/quantity:0;
   const gross=subtotal>0?num(item.subtotal)+share*(num(o.gross)-subtotal):num(o.gross)*share;
   const net=num(o.gross)>0?gross*num(o.net??o.gross)/num(o.gross):gross;
   const product=catalog.get(item.code);
   const grams=known(item.totalGrams)?num(item.totalGrams):null;
   const hours=known(item.hours)?num(item.hours):null;
   const cost=known(item.productionCost)?num(item.productionCost):null;
   const packaging=num(o.packagingCost)*share;
   const key=opts.group==='variant'?String(item.code):String(product?.baseCode||item.code);
   const line={key,code:item.code,name:product?.name||item.product||'Producto',units:num(item.quantity),gross,net,
    grams,hours,cost:cost===null?null:cost+packaging,optionalSales:num(item.optionalSupply?.saleAmount),
    date:o.date,month,orderId:o.row};
   allLines.push(line);
   if(month){monthMap.get(month).units+=line.units;monthMap.get(month).revenue+=gross}
  }
 }
 const byKey=new Map(),byCode=new Map();
 for(const line of allLines){
  const row=byKey.get(line.key)||{key:line.key,grams:0,hours:0,hasGrams:true,hasHours:true,cost:0,hasCost:true,
   net:0,units:0,optionalSales:0,items:0};
  row.net+=line.net;row.units+=line.units;row.optionalSales+=line.optionalSales;row.items++;
  if(line.grams===null)row.hasGrams=false;else row.grams+=line.grams;
  if(line.hours===null||line.hours===0)row.hasHours=false;else row.hours+=line.hours;
  if(line.cost===null)row.hasCost=false;else row.cost+=line.cost;
  byKey.set(line.key,row);
  const xs=byCode.get(line.code)||[];xs.push(line);byCode.set(line.code,xs);
 }
 const opGrouped=new Map();
 for(const [code,logs] of opByCode){
  const p=catalog.get(code),key=opts.group==='variant'?code:String(p?.baseCode||code);
  const a=opGrouped.get(key)||{produced:0,failed:0,hours:0,waste:0,labor:0,entries:0};
  for(const op of logs){a.produced+=num(op.quantity);a.failed+=num(op.failedUnits);
   a.hours+=num(op.actualHours);a.waste+=num(op.wasteGrams);a.labor+=num(op.laborCost);a.entries++}
  opGrouped.set(key,a);
 }
 const enriched=basic.rows.map(row=>{
  const m=byKey.get(row.key),op=opGrouped.get(row.key),product=catalog.get(row.key)||catalog.get(row.code);
  const catalogueHours=products.filter(p=>String(p.baseCode||p.code)===String(row.key)&&num(p.hours)>0);
  const avgHours=m?.hasHours&&m?.hours>0?m.hours:
   catalogueHours.length===1&&num(catalogueHours[0].hours)>0?num(catalogueHours[0].hours)*row.units:null;
  const contributionHour=row.profit!==null&&avgHours>0?rnd(row.profit/avgHours):null;
  const contributionGram=row.profit!==null&&m?.hasGrams&&m.grams>0?rnd(row.profit/m.grams):null;
  const observedHours=op?.produced>0&&op.hours>0?op.hours/op.produced:null;
  const observedFailure=op?.produced>0?op.failed/op.produced:null;
  const catalogHours=product&&num(product.hours)>0?num(product.hours):null;
  const variance=observedHours!==null&&catalogHours?observedHours/catalogHours-1:null;
  const lossLabor=op?.entries?op.labor:null;
  return {...row,grams:m?.hasGrams?rnd(m.grams):null,printHours:avgHours?rnd(avgHours):null,
   contributionHour,contributionGram,personalizationRevenue:rnd(m?.optionalSales||0),
   failureRate:observedFailure,actualHoursPerUnit:observedHours,
   estimatedHoursPerUnit:catalogHours,timeVariance:variance,
   registeredWasteGrams:op?.entries?rnd(op.waste):null,registeredLaborCost:lossLabor,
   observationCount:op?.entries||0};
 });
 const contributionValid=enriched.filter(x=>x.contributionHour!==null);
 const unitCut=median(enriched.map(x=>x.units)),hourCut=median(contributionValid.map(x=>x.contributionHour));
 const quadrants={star:[],opportunity:[],busy:[],review:[],unknown:[]};
 for(const row of enriched){
  if(row.contributionHour===null){quadrants.unknown.push(row);continue}
  const highDemand=row.units>=unitCut,highReturn=row.contributionHour>=hourCut;
  quadrants[highDemand?(highReturn?'star':'busy'):(highReturn?'opportunity':'review')].push(row);
 }
 const profitability=enriched.filter(x=>x.profit!==null&&x.profit>0).sort((a,b)=>b.profit-a.profit);
 const profitSum=profitability.reduce((a,x)=>a+x.profit,0);
 let cumulative=0;
 const pareto=profitability.map((x,i)=>{cumulative+=x.profit;return {name:x.name,profit:x.profit,
  cumulative:profitSum>0?cumulative/profitSum:0,index:i+1}});
 const share80=pareto.findIndex(x=>x.cumulative>=.8)+1;
 const months=[...monthMap.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(x=>({...x,units:rnd(x.units),revenue:rnd(x.revenue)}));
 const quoteList=Array.isArray(state.quoteDrafts)?state.quoteDrafts:[];
 const accepted=quoteList.filter(q=>q.status==='Aceptada'),sent=quoteList.filter(q=>['Enviada','Aceptada','Rechazada'].includes(q.status));
 const quotes={total:quoteList.length,sent:sent.length,accepted:accepted.length,
  rejected:quoteList.filter(q=>q.status==='Rechazada').length,
  pending:quoteList.filter(q=>q.status==='Enviada').length,
  acceptanceRate:sent.length?accepted.length/sent.length:null,
  byCode:[...new Set(quoteList.map(q=>q.code).filter(Boolean))].map(code=>{
   const list=quoteList.filter(q=>q.code===code);
   const contacted=list.filter(q=>['Enviada','Aceptada','Rechazada'].includes(q.status));
   const accepted=list.filter(q=>q.status==='Aceptada');
   return {code,name:catalog.get(code)?.name||list[0].productName||code,total:list.length,sent:contacted.length,
    accepted:accepted.length,acceptanceRate:contacted.length?accepted.length/contacted.length:null,
    value:accepted.reduce((sum,q)=>sum+num(q.total),0)};
  }).sort((a,b)=>b.total-a.total)};
 const recommendations=[];
 if(quadrants.star.length)recommendations.push({type:'prioritize',title:'Priorizar estrellas',
  description:'Reserva capacidad de impresión para '+quadrants.star.slice(0,2).map(p=>p.name).join(' y ')+'.'});
 if(quadrants.busy.length)recommendations.push({type:'optimize',title:'Revisar precios y tiempos',
  description:'Los productos populares con baja contribución por hora consumen capacidad. Evalúa mejorar el tiempo o el precio.'});
 if(quadrants.opportunity.length)recommendations.push({type:'promote',title:'Promocionar oportunidades',
  description:'Hay productos que generan más por hora pero venden menos. Prueba darles mayor visibilidad.'});
 if(enriched.some(x=>x.timeVariance!==null&&x.timeVariance>.15))recommendations.push({type:'time',title:'Tiempo real superior al estimado',
  description:'Algunas impresiones observadas superan más del 15% el tiempo previsto. Revisa los perfiles y costos.'});
 if(quoteList.length&&!quotes.acceptanceRate)recommendations.push({type:'quotes',title:'Revisar cotizaciones enviadas',
  description:'Todavía no hay cotizaciones aceptadas en el registro; confirma los estados para medir la conversión.'});
 if(enriched.some(x=>x.contributionHour===null))recommendations.push({type:'data',title:'Completar costos y tiempos',
  description:'Algunos productos no tienen suficiente información histórica para calcular contribución por hora.'});
 return {base:basic,products:enriched,quadrants,pareto,share80,positiveProducts:profitability.length,
  months,quotes,operations:validOperations(operations),recommendations,
  medians:{units:unitCut,contributionHour:hourCut},
  topHour:contributionValid.slice().sort((a,b)=>b.contributionHour-a.contributionHour).slice(0,10),
  topGram:enriched.filter(x=>x.contributionGram!==null).sort((a,b)=>b.contributionGram-a.contributionGram).slice(0,10),
  warnings:['Los datos por hora usan horas históricas de pedidos cuando existen; en su defecto, la receta del catálogo solo sirve como estimación.',
   'Los registros de fallas, mano de obra y tiempos reales son observaciones independientes: no se descuentan dos veces de pedidos históricos.',
   'El gráfico de cotizaciones usa estados marcados manualmente; no mide contactos que nunca se registraron.']};
}
const median=values=>{const a=values.filter(x=>x!==null&&Number.isFinite(x)).sort((a,b)=>a-b);if(!a.length)return null;const i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
