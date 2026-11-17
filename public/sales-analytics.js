// Inteligencia comercial: análisis de ventas reales, no de cotizaciones.
// Estadísticas históricas basadas en costos congelados de cada pedido.
// Gastos generales, fallas, diezmos y retiros no se prorratean por producto.
const N=value=>{const n=Number(value);return Number.isFinite(n)?n:0};
const round=value=>Math.round((value+Number.EPSILON)*100)/100;
const validDate=value=>{
 const s=String(value||'').trim();
 let year,month,day;
 if(/^\d{4}-\d{2}-\d{2}/.test(s)){[year,month,day]=s.slice(0,10).split('-').map(Number)}
 else if(/^\d{2}\/\d{2}\/\d{4}$/.test(s)){[day,month,year]=s.split('/').map(Number)}
 else return null;
 const d=new Date(year,month-1,day);
 return d.getFullYear()===year&&d.getMonth()+1===month&&d.getDate()===day?d:null;
};
export const ANALYTICS_PERIODS=[
 ['all','Todo el historial'],['30','Últimos 30 días'],['90','Últimos 90 días'],
 ['year','Este año'],['custom','Fechas personalizadas']
];
export const ANALYTICS_SORTS=[
 ['units','Más vendidos'],['revenue','Mayor facturación'],
 ['profit','Mayor utilidad estimada'],['margin','Mayor margen'],
 ['orders','Más pedidos'],['unitProfit','Mayor utilidad por unidad']
];
export function analyticsDateRange({period='all',from='',to='',today=new Date()}={}){
 const end=new Date(today.getFullYear(),today.getMonth(),today.getDate());
 if(period==='all')return {from:null,to:null};
 if(period==='custom'){
  const start=from?validDate(from):null,finish=to?validDate(to):null;
  return {from:start,to:finish,invalid:!!((from&&!start)||(to&&!finish)||(start&&finish&&start>finish))};
 }
 if(period==='year')return {from:new Date(end.getFullYear(),0,1),to:end};
 const days=period==='30'?30:period==='90'?90:null;
 if(!days)return {from:null,to:null};
 const start=new Date(end);start.setDate(end.getDate()-(days-1));
 return {from:start,to:end};
}
function getLines(order){
 const items=Array.isArray(order.items)&&order.items.length?order.items:null;
 if(items)return items.map(item=>({
  code:String(item.code||order.code||''),name:String(item.product||order.product||'Sin nombre'),
  variant:String(item.variantLabel||''),units:N(item.quantity),
  revenue:N(item.subtotal),cost:Number.isFinite(Number(item.productionCost))?N(item.productionCost):null,
  unitPrice:N(item.baseUnitPrice??item.unitPrice??item.price),
  optionalSale:N(item.optionalSupply?.saleAmount)
 })).filter(item=>item.units>0);
 if(!(N(order.quantity)>0))return [];
 return [{
  code:String(order.code||''),name:String(order.product||'Sin nombre'),variant:String(order.variantLabel||''),
  units:N(order.quantity),revenue:N(order.gross),cost:Number.isFinite(Number(order.cost))?N(order.cost):null,
  unitPrice:N(order.price),optionalSale:0
 }];
}
export function buildSalesAnalytics(sales=[],products=[],options={}){
 const {period='all',from='',to='',status='all',group='product',sort='units',limit=10,today=new Date()}=options;
 const range=analyticsDateRange({period,from,to,today});
 if(range.invalid)return {error:'Revisa las fechas del filtro: el inicio no puede superar el término.',rows:[],totals:null,range};
 const catalog=new Map((products||[]).filter(p=>p?.code).map(p=>[String(p.code),p]));
 const groups=new Map();
 const orders=[],skipped=[];
 const knownStatuses=new Set(['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado']);
 for(const order of sales||[]){
  if(!order||!knownStatuses.has(order.status))continue;
  if(status==='delivered'&&order.status!=='Entregado')continue;
  if(status==='paid'&&order.payment!=='Pagado')continue;
  const date=validDate(order.date);
  if(range.from&&(!date||date<range.from))continue;
  if(range.to&&(!date||date>range.to))continue;
  orders.push(order);
  const lines=getLines(order);
  if(!lines.length){skipped.push(order);continue}
  const lineTotal=lines.reduce((a,x)=>a+x.revenue,0);
  const factor=N(order.gross)>0?N(order.gross):lineTotal;
  const overhead=N(order.packagingCost);
  for(const line of lines){
   const product=catalog.get(line.code);
   const key=group==='variant'?line.code:(String(product?.baseCode||line.code)||line.name);
   const label=group==='variant'
    ?(line.variant?line.name+' · '+line.variant:line.name)
    :String(catalog.get(key)?.name||line.name);
   const weight=lineTotal>0?line.revenue/lineTotal:line.units/lines.reduce((sum,i)=>sum+i.units,0);
   const gross=itemsSafeGross(lines,order,line,weight,factor);
   const net=gross*(N(order.gross)>0?N(order.net??order.gross)/N(order.gross):1);
   const production=line.cost;
   const cost=production===null?null:production+overhead*weight;
   if(!groups.has(key))groups.set(key,{key,name:label,code:line.code,units:0,orders:new Set(),revenue:0,net:0,cost:0,costKnown:true,
    knownRevenue:0,knownNet:0,knownCost:0,products:new Set(),priceSum:0,priceUnits:0,optionalSales:0});
   const row=groups.get(key);
   row.units+=line.units;row.orders.add(String(order.row||order.date+'|'+order.client));
   row.revenue+=gross;row.net+=net;row.products.add(line.code);row.optionalSales+=line.optionalSale;
   row.priceSum+=line.unitPrice*line.units;row.priceUnits+=line.units;
   if(cost===null)row.costKnown=false;
   else {row.cost+=cost;row.knownCost+=cost;row.knownNet+=net;row.knownRevenue+=gross}
  }
 }
 const rows=[...groups.values()].map(row=>{
  const profit=row.costKnown?row.net-row.cost:null;
  const margin=profit!==null&&row.net>0?profit/row.net:null;
  return {...row,orders:row.orders.size,variants:row.products.size,
   revenue:round(row.revenue),net:round(row.net),cost:row.costKnown?round(row.cost):null,
   profit:profit===null?null:round(profit),margin,
   price:row.priceUnits?round(row.priceSum/row.priceUnits):null,
   costPerUnit:row.costKnown&&row.units?round(row.cost/row.units):null,
   unitProfit:profit!==null&&row.units?round(profit/row.units):null,
   optionalSales:round(row.optionalSales)};
 });
 const key=['units','revenue','profit','margin','orders','unitProfit'].includes(sort)?sort:'units';
 rows.sort((a,b)=>{
  const va=a[key],vb=b[key];if(va===null&&vb!==null)return 1;if(vb===null&&va!==null)return -1;
  return (N(vb)-N(va))||(b.revenue-a.revenue)||a.name.localeCompare(b.name,'es');
 });
 const totals={orders:orders.length,units:rows.reduce((v,x)=>v+x.units,0),
  revenue:round(rows.reduce((v,x)=>v+x.revenue,0)),net:round(rows.reduce((v,x)=>v+x.net,0)),
  knownCost:round(rows.reduce((v,x)=>v+x.knownCost,0)),
  knownNet:round(rows.reduce((v,x)=>v+x.knownNet,0)),
  costComplete:rows.every(x=>x.costKnown),products:rows.length,
  skippedOrders:skipped.length};
 totals.cost=totals.costComplete?totals.knownCost:null;
 totals.profit=totals.costComplete?round(totals.net-totals.cost):null;
 totals.margin=totals.profit!==null&&totals.net>0?totals.profit/totals.net:null;
 totals.averageOrder=totals.orders?round(totals.revenue/totals.orders):0;
 return {rows,top:rows.slice(0,Math.max(1,limit)),totals,range,sort:key,period,status,group};
}
function itemsSafeGross(lines,order,line,weight,gross){
 if(lines.length===1)return gross;
 return N(line.revenue)+(gross-lines.reduce((a,x)=>a+x.revenue,0))*weight;
}
export function catalogPriceComparison(products=[],{sort='margin',limit=12}={}){
 const entries=(products||[]).filter(p=>p&&p.active!==false&&!p.archivedAt&&!p.isBase);
 const rows=entries.map(p=>{
  const price=N(p.price);
  const cost=Number.isFinite(Number(p.unitCost))?N(p.unitCost):null;
  const incomplete=Boolean(p.costIncomplete)||cost===null;
  return {code:String(p.code||''),name:String(p.name||'Producto'),price,
   cost:incomplete?null:cost,profit:incomplete?null:round(price-cost),margin:!incomplete&&price>0?(price-cost)/price:null,
   complete:!incomplete};
 });
 rows.sort((a,b)=>sort==='price'?(b.price-a.price):sort==='cost'?(N(b.cost)-N(a.cost)):
  sort==='profit'?(N(b.profit)-N(a.profit)):(N(b.margin)-N(a.margin)));
 return rows.slice(0,limit);
}
