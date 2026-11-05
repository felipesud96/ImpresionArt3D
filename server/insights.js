// Resúmenes operativos y comerciales derivados de pedidos e inventario.
// Sin escribir datos del usuario ni modificar las fórmulas de Sheets.
const N=n=>Number.isFinite(Number(n))?Number(n):0;
const D=value=>{
 const v=String(value||'');if(/^\d{2}\/\d{2}\/\d{4}/.test(v))return v.slice(6,10)+'-'+v.slice(3,5)+'-'+v.slice(0,2);
 if(/^\d{4}-\d{2}-\d{2}/.test(v))return v.slice(0,10);return '';
};
const key=name=>String(name||'').trim().toLocaleLowerCase('es-CL').replace(/\s+/g,' ');
const decimal=n=>Math.round(n*100)/100;
export function deriveCustomers(sales=[]){
 const m=new Map();
 for(const o of sales){
  if(!o.client||o.status==='Cancelado')continue;
  const id=key(o.client);
  if(!id)continue;
  if(!m.has(id))m.set(id,{id,name:o.client,orders:0,sales:0,paidSales:0,lastDate:'',lastOrderRow:0,phone:'',products:[],totalUnits:0});
  const c=m.get(id);c.orders++;c.sales+=N(o.gross);c.totalUnits+=N(o.quantity);
  if(o.payment==='Pagado')c.paidSales+=N(o.gross);
  const date=D(o.date);if(date>=c.lastDate){c.lastDate=date;c.lastOrderRow=o.row;if(o.phone)c.phone=o.phone;}
  const names=Array.isArray(o.items)&&o.items.length?o.items.map(x=>x.product):[o.product];
  for(const name of names)if(name&&!c.products.includes(name))c.products.push(name);
 }
 return [...m.values()].sort((a,b)=>b.lastDate.localeCompare(a.lastDate)||b.sales-a.sales).map(c=>({
  ...c,sales:decimal(c.sales),paidSales:decimal(c.paidSales),products:c.products.slice(0,7)
 }));
}
export function computeProduction(sales=[],products=[],date=''){
 const today=D(date)||new Date().toISOString().slice(0,10),statuses=['Por hacer','Imprimiendo','Impreso','Por entregar'];
 const codes=new Map(products.map(x=>[x.code,x]));
 const columns=statuses.map(status=>({status,orders:[]}));
 let pendingHours=0,late=0;
 for(const o of sales){
  const column=columns.find(c=>c.status===o.status);
  if(!column)continue;
  const product=codes.get(o.code);
  const hours=Array.isArray(o.items)&&o.items.length?
   o.items.reduce((sum,item)=>sum+N(item.hours||N(codes.get(item.code)?.hours)*N(item.quantity)),0):
   N(product?.hours)*N(o.quantity);
  pendingHours+=hours;
  const due=D(o.delivery);
  const overdue=Boolean(due&&due<today);
  if(overdue)late++;
  column.orders.push({row:o.row,client:o.client,code:o.code,product:o.product||product?.name||o.code,
    quantity:o.quantity,date:o.date,delivery:due,hours:decimal(hours),overdue,status:o.status,variant:o.variantLabel||'',
    items:Array.isArray(o.items)?o.items.map(item=>({code:item.code,product:item.product,quantity:item.quantity,hours:item.hours,
      unitPrice:item.unitPrice,subtotal:item.subtotal,totalGrams:item.totalGrams,colors:item.colors})):[]});
 }
 for(const c of columns)c.orders.sort((a,b)=>(b.overdue-a.overdue)||String(a.delivery||'9999').localeCompare(String(b.delivery||'9999'))||b.row-a.row);
 return {columns,late,pendingHours:decimal(pendingHours),pendingOrders:columns.reduce((sum,c)=>sum+c.orders.length,0)};
}
export function reorderSuggestions(state){
 const pending=state.sales?.filter(x=>!['Entregado','Cancelado'].includes(x.status))||[];
 const requests=[];
 for(const i of state.inventory||[]){
  const minimum=N(i.minimum??200),available=N(i.available);
  if(available<minimum)requests.push({type:'Filamento',name:i.color,unit:'g',available,minimum,
   buy:Math.ceil(Math.max(0,minimum-available)),costPerUnit:N(i.costPerGram)});
 }
 for(const i of state.packaging?.items||[]){
  const available=N(i.available),minimum=N(i.minimum);
  if(available<minimum)requests.push({type:'Empaque',name:i.name,unit:'un.',available,minimum,
   buy:Math.ceil(Math.max(0,minimum-available)),costPerUnit:N(i.unitCost)});
 }
 return requests.sort((a,b)=>a.type.localeCompare(b.type)||a.available-b.available);
}
export function businessInsights(state){
 const customers=deriveCustomers(state.sales);
 const production=computeProduction(state.sales,state.products);
 const reorder=reorderSuggestions(state);
 const searchItems=[
  ...state.products.filter(p=>!p.isVariant).map(x=>({type:'Producto',label:x.name,detail:x.code,route:'catalogo',id:x.code})),
  ...state.sales.map(x=>({type:'Pedido',label:x.product||x.code,detail:'#'+(x.row-5)+' · '+x.client+
    (x.items?.length?' · '+x.items.map(i=>i.product).join(', '):''),route:'pedidos',id:String(x.row)})),
  ...customers.map(x=>({type:'Cliente',label:x.name,detail:x.orders+' pedidos',route:'clientes',id:x.id})),
  ...(state.inventory||[]).map(x=>({type:'Filamento',label:x.color,detail:Math.round(N(x.available))+' g',route:'inventario',id:x.color})),
  ...(state.packaging?.items||[]).map(x=>({type:'Empaque',label:x.name,detail:Math.round(N(x.available))+' un.',route:'inventario',id:x.code}))
 ];
 return {...state,insights:{customers,production,reorder,searchItems,clientCount:customers.length,
  unverifiedSheetCosts:(state.sales||[]).filter(x=>x.costFrozen!==true).length}};
}
export function priceGuidance(q,{targetMargin=.35}={}){
 const margin=Number(targetMargin);
 if(!Number.isFinite(margin)||margin<0||margin>=.95)throw Object.assign(new Error('El margen objetivo debe estar entre 0% y 94%.'),{status:400});
 const tax=q.boleta==='Sí'?q.vat/(q.net||1):0;
 const divisor=1-margin;
 const minimumGross=Math.ceil(q.cost*(1+tax)/q.quantity);
 const targetGross=Math.ceil(q.cost/divisor*(1+tax)/q.quantity);
 return {breakEvenUnit:minimumGross,recommendedUnit:targetGross,marginTarget:margin,
   note:'Valores de referencia; incluye costo estimado de producción y empaque, no gastos fijos no asignados.'};
}
