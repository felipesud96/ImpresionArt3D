// Presentación reversible de pedidos relacionados por cliente.
export function orderGroupEntries(sales=[],orderGroups=[],{filter='Todos',query=''}={}){
 const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLocaleLowerCase('es-CL').trim();
 const needle=normalize(query);
 const matches=o=>(filter==='Todos'||o.status===filter)&&
   normalize([o.product,o.code,o.client,o.detail,...(o.items||[]).map(i=>i.product+' '+i.code)].join(' ')).includes(needle);
 const byRow=new Map(sales.map(o=>[Number(o.row),o]));
 const grouped=new Map();
 for(const group of orderGroups){
  for(const row of group.rows||[])grouped.set(Number(row),group);
 }
 const seen=new Set(),entries=[];
 for(const o of [...sales].sort((a,b)=>b.row-a.row)){
  const group=grouped.get(Number(o.row));
  if(!group){if(matches(o))entries.push({type:'single',order:o});continue;}
  if(seen.has(group.id))continue;
  seen.add(group.id);
  const members=group.rows.map(row=>byRow.get(Number(row))).filter(Boolean)
   .sort((a,b)=>b.row-a.row);
  if(members.some(matches))entries.push({type:'group',group,orders:members});
 }
 return entries;
}
export function groupOverview(orders=[]){
 const n=x=>Number.isFinite(Number(x))?Number(x):0;
 const total=key=>orders.reduce((sum,o)=>sum+n(o[key]),0);
 return {
  orderCount:orders.length,
  quantity:total('quantity'),
  gross:total('gross'),
  totalGrams:total('totalGrams'),
  cost:orders.reduce((s,o)=>s+n(o.cost)+n(o.packagingCost),0),
  profit:orders.reduce((s,o)=>s+n(o.profitAfterPackaging??o.profit),0),
  paid:orders.some(o=>o.paidAmount===null)?null:total('paidAmount'),
  balance:orders.some(o=>o.balance===null)?null:total('balance')
 };
}
