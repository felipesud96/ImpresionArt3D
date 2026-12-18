// Cálculos de presentación. No altera stock, cobros ni estado persistente.
const number=value=>Number.isFinite(Number(value))?Number(value):0;
export const normalized=value=>String(value||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-CL').replace(/\s+/g,' ');
export function isoDay(value){
 const raw=String(value||'').trim();
 if(/^\d{4}-\d{2}-\d{2}/.test(raw))return raw.slice(0,10);
 if(/^\d{2}\/\d{2}\/\d{4}/.test(raw))return raw.slice(6,10)+'-'+raw.slice(3,5)+'-'+raw.slice(0,2);
 return '';
}
export const isOpenOrder=o=>!['Entregado','Cancelado'].includes(o.status);
export function actionTasks(state,today=new Date().toISOString().slice(0,10)){
 const sales=state.sales||[],inventory=state.inventory||[],supplies=state.packaging?.items||[];
 const tasks=[];
 const add=(priority,kind,label,detail,route,row=0,action='',color='')=>tasks.push({priority,kind,label,detail,route,row,action,color});
 for(const order of sales){
  const due=isoDay(order.delivery);
  if(isOpenOrder(order)&&due&&due<today)add(0,'entrega','Pedido #'+(number(order.row)-5)+' atrasado',order.client+' · '+due,'pedidos',order.row,'order-meta');
  else if(isOpenOrder(order)&&due&&due<=today)add(1,'entrega','Entrega para hoy · #'+(number(order.row)-5),order.client,'pedidos',order.row,'order-meta');
  if(isOpenOrder(order)&&due&&due>today){
   const offset=(Date.parse(due+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000;
   if(offset>=0&&offset<=2)add(2,'entrega','Próxima entrega · #'+(number(order.row)-5),order.client+' · '+due,'pedidos',order.row,'order-meta');
  }
  if(order.status!=='Cancelado'&&order.balance!=null&&number(order.balance)>0)
   add(4,'cobro','Pago pendiente · #'+(number(order.row)-5),order.client+' · saldo registrado','pedidos',order.row,'payment');
 }
 for(const filament of inventory)if(number(filament.available)<number(filament.minimum??200))
  add(2,'stock','Reponer '+filament.color,Math.max(0,number(filament.available))+' g libres · mínimo '+number(filament.minimum??200)+' g','filamentos',0,'new-purchase',filament.color);
 for(const supply of supplies)if(supply.active!==false&&number(supply.available)<number(supply.minimum??0))
  add(3,'stock','Reponer '+supply.name,Math.max(0,number(supply.available))+' unidades libres','empaques',0,'new-pack-purchase');
 for(const purchase of state.purchases||[])if(purchase.received===false)
  add(3,'compra','Compra pendiente de recibir',purchase.description||purchase.color||purchase.category,'compras',purchase.row);
 // Automatización local: sugerir seguimientos, nunca enviar mensajes por sí sola.
 for(const contact of Object.values(state.commercial?.contacts||{})){
  const due=isoDay(contact?.followUpDate);
  if(due&&due<=today&&contact.name)
   add(3,'cliente','Revisar seguimiento · '+contact.name,'Programado '+due+' · contacto manual','clientes');
 }
 for(const quote of state.quoteDrafts||[]){
  const sent=isoDay(quote.updatedAt);
  if(quote.status!=='Enviada'||!sent)continue;
  const days=(Date.parse(today+'T12:00:00Z')-Date.parse(sent+'T12:00:00Z'))/86400000;
  if(days>=7)add(4,'cotizacion','Revisar cotización enviada · '+(quote.customer||quote.code||'Cliente'),
    'Hace '+Math.floor(days)+' días sin confirmar · revisar antes de contactar','cotizaciones');
 }
 return tasks.sort((a,b)=>a.priority-b.priority||a.label.localeCompare(b.label,'es')).slice(0,18);
}
export function customerOrders(state,name){
 const identity=normalized(name);
 const orders=(state.sales||[]).filter(o=>normalized(o.client)===identity&&o.status!=='Cancelado').sort((a,b)=>number(b.row)-number(a.row));
 const totals=orders.reduce((a,o)=>{
  a.sales+=number(o.gross);
  a.paid+=o.paidAmount==null?(o.payment==='Pagado'?number(o.gross):0):number(o.paidAmount);
  a.balance+=o.balance==null?Math.max(0,number(o.gross)-(o.payment==='Pagado'?number(o.gross):0)):Math.max(0,number(o.balance));
  return a;
 },{sales:0,paid:0,balance:0});
 return {name,orders,...totals,phone:orders.find(o=>o.phone)?.phone||''};
}
export function productProfitability(state){
 const totals=new Map();
 for(const order of state.sales||[]){
  if(order.status==='Cancelado')continue;
  const items=Array.isArray(order.items)&&order.items.length?order.items:[{code:order.code,product:order.product,quantity:order.quantity,subtotal:order.gross}];
  const gross=number(order.gross),profit=number(order.profitAfterPackaging??order.profit);
  const subtotal=items.reduce((a,x)=>a+number(x.subtotal||number(x.unitPrice)*number(x.quantity)),0);
  for(const item of items){
   const code=item.code||item.product||'Sin código';
   if(!totals.has(code))totals.set(code,{code,name:item.product||code,sales:0,profit:0,orders:0,units:0});
   const target=totals.get(code),share=subtotal>0?number(item.subtotal||number(item.unitPrice)*number(item.quantity))/subtotal:1/items.length;
   target.sales+=gross*share;target.profit+=profit*share;target.units+=number(item.quantity);target.orders++;
  }
 }
 return [...totals.values()].map(t=>({...t,margin:t.sales?t.profit/t.sales:0})).sort((a,b)=>b.profit-a.profit);
}
export function comprehensiveSearchItems(state){
 const old=Array.isArray(state.insights?.searchItems)?state.insights.searchItems:[];
 const rows=[...old];
 for(const o of state.sales||[])rows.push({type:'Pedido',label:'Pedido #'+(number(o.row)-5)+' · '+(o.client||''),detail:(o.product||'')+' '+(o.status||''),route:'pedidos',query:o.client||o.product||''});
 for(const p of state.products||[])if(p.active!==false&&!p.archivedAt)rows.push({type:'Producto',label:p.name||p.code,detail:p.code||'',route:'catalogo',query:p.name||p.code});
 for(const x of state.inventory||[])rows.push({type:'Filamento',label:x.color,detail:'Stock: '+number(x.available)+' g',route:'filamentos',query:x.color});
 for(const x of state.packaging?.items||[])rows.push({type:x.kind==='insumo'?'Insumo':'Empaque',label:x.name,detail:'Stock: '+number(x.available)+' un.',route:'empaques',query:x.name});
 for(const x of state.purchases||[])rows.push({type:'Compra',label:x.description||x.color||x.category||'Compra',detail:(x.supplier||'')+' · '+(x.received?'Recibida':'Por recibir'),route:'compras',query:x.description||x.color||x.category});
 for(const x of state.insights?.customers||[])rows.push({type:'Cliente',label:x.name,detail:x.orders+' pedido(s)',route:'clientes',query:x.name});
 const seen=new Set();return rows.filter(x=>{
  const signature=[x.route,normalized(x.label),normalized(x.detail)].join('|');
  if(seen.has(signature))return false;seen.add(signature);return true;
 });
}
export function groupPurchasesByMaterial(state,name){
 return (state.purchases||[]).filter(p=>normalized(p.color)===normalized(name)).sort((a,b)=>number(b.row)-number(a.row));
}

// Clientes: recurrente (2+ pedidos), ticket promedio y días desde el último pedido. «Inactivo» = 90 días o más sin comprar.
export function customerInsight(c,today){
 const last=isoDay(c.lastDate),days=last&&today?Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(last+'T12:00:00Z'))/86400000):null;
 const orders=number(c.orders);
 return {...c,daysSince:days,avgTicket:orders?Math.round(number(c.sales)/orders):0,recurring:orders>=2,inactive:days!==null&&days>=90};
}
export const CUSTOMER_SEGMENTS=[['todos','Todos'],['recurrentes','Recurrentes'],['inactivos','Sin comprar hace 90+ días']];
export function filterCustomers(list,segment){
 return segment==='recurrentes'?list.filter(c=>c.recurring):segment==='inactivos'?list.filter(c=>c.inactive).sort((a,b)=>number(b.sales)-number(a.sales)):list;
}
// Por pagar: pedidos activos con saldo pendiente.
export function pendingPayments(sales){
 const open=(sales||[]).filter(o=>o.status!=='Cancelado'&&(o.balance==null?o.payment!=='Pagado':number(o.balance)>0));
 return {count:open.length,amount:open.reduce((a,o)=>a+(o.balance==null?number(o.gross):number(o.balance)),0),rows:open.map(o=>o.row)};
}
// Utilidad por hora de impresión de cada producto (para saber qué conviene vender).
export function withProfitPerHour(rows,products){
 const hours=new Map((products||[]).map(p=>[p.code,number(p.hours)]));
 return rows.map(r=>{const h=(hours.get(r.code)||0)*number(r.units);return {...r,printHours:h,profitPerHour:h>0?r.profit/h:null}});
}

// ---- Finanzas: mes actual y acumulado -------------------------------------------------
const MES3=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
// Identificador AAAA-MM de un mes del reporte (usa monthId; si no existe, lo deduce del nombre, p. ej. «dic 2026»).
export function monthIdOf(m){
  if(/^\d{4}-\d{2}$/.test(m?.monthId||''))return m.monthId;
  const t=String(m?.key||'').toLowerCase().match(/([a-zñ]{3})[a-z.]*\s+(\d{4})/);
  const i=t?MES3.indexOf(t[1]):-1;
  return i<0?'':`${t[2]}-${String(i+1).padStart(2,'0')}`;
}
const SUM_FIELDS=['sales','vat','production','expenses','waste','packagingCost','profit','profitAfterPackaging','tithe','titheAfterPackaging','afterTithe','afterTitheAfterPackaging','saved','suggestedSavings','liabilities'];
// Suma de todos los meses desde el primero registrado hasta el mes indicado (inclusive).
export function accumulatedMonth(months,uptoId){
  const list=(months||[]).filter(m=>{const id=monthIdOf(m);return !id||!uptoId||id<=uptoId});
  const out={key:'Acumulado',accumulated:true,monthsCount:list.length,from:list.map(monthIdOf).filter(Boolean).sort()[0]||''};
  for(const f of SUM_FIELDS)out[f]=Math.round(list.reduce((a,m)=>a+(Number(m[f])||0),0));
  return out;
}
// Mes que se muestra en Finanzas. «actual» = el mes de hoy (si aún no tiene movimientos, se muestra en cero).
export function financeMonth(months,selection,todayId){
  const list=months||[];
  if(selection==='acum')return {month:accumulatedMonth(list,todayId),index:-1};
  if(selection==='actual'||selection===undefined){
    const i=list.findIndex(m=>monthIdOf(m)===todayId);
    if(i>=0)return {month:list[i],index:i};
    if(!todayId)return {month:list[0]||{},index:0};
    const [y,mo]=todayId.split('-').map(Number);
    const key=new Intl.DateTimeFormat('es-CL',{month:'short',year:'numeric'}).format(new Date(Date.UTC(y,mo-1,1)));
    return {month:{key,monthId:todayId,empty:true},index:-1};
  }
  const i=Math.max(0,Math.min(list.length-1,Number(selection)||0));
  return {month:list[i]||{},index:i};
}
