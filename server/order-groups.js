// Agrupación lógica y reversible de pedidos: no modifica ventas ni líneas de cobro.
// Cada pedido sigue siendo la única fuente de verdad de pagos, stock, utilidad y entregas.
const error=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const normalizeClient=value=>String(value||'').trim().normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-CL').replace(/\s+/g,' ');
const number=v=>Number.isFinite(Number(v))?Number(v):0;
export function resolveOrderGroups(state){
 const groups=Array.isArray(state?.orderGroups)?state.orderGroups:[];
 const existing=new Map((state?.sales||[]).map(s=>[s.row,s]));
 return groups.map(g=>({...g,orders:g.rows.map(row=>existing.get(row)).filter(Boolean)}));
}
export function groupOrders(state,{rows=[]}={}){
 if(!Array.isArray(rows)||rows.length<2||rows.length>30)
  error('Selecciona entre 2 y 30 pedidos para agrupar.');
 if(!rows.every(r=>Number.isSafeInteger(r)&&r>0)||new Set(rows).size!==rows.length)
  error('La selección contiene números de pedido repetidos o inválidos.');
 const sales=new Map((state.sales||[]).map(s=>[Number(s.row),s]));
 const items=rows.map(row=>sales.get(row));
 if(items.some(s=>!s))error('Uno de los pedidos ya no existe. Actualiza la página.',409);
 if(items.some(s=>s.status==='Cancelado'))
  error('Los pedidos cancelados no se pueden agrupar.',409);
 const client=normalizeClient(items[0].client);
 if(!client||items.some(s=>normalizeClient(s.client)!==client))
  error('Solo puedes agrupar pedidos del mismo cliente. Revisa los nombres antes de continuar.',409);
 state.orderGroups||=[];
 const already=new Set(state.orderGroups.flatMap(g=>g.rows));
 if(rows.some(r=>already.has(r)))error('Uno de los pedidos ya pertenece a un grupo. Desagrúpalo primero.',409);
 const id=state.orderGroups.reduce((max,g)=>Math.max(max,Number(g.id)||0),0)+1;
 const record={id,client:items[0].client,rows:[...rows].sort((a,b)=>b-a),createdAt:new Date().toISOString()};
 state.orderGroups.push(record);
 return {id,rows:record.rows,client:record.client,count:record.rows.length,
  total:items.reduce((sum,s)=>sum+number(s.gross),0)};
}
export function ungroupOrders(state,{id}={}){
 if(!Number.isSafeInteger(Number(id))||Number(id)<1)error('Grupo inválido.');
 const groups=state.orderGroups||[];
 const existing=groups.find(g=>g.id===Number(id));
 if(!existing)error('No se encontró el grupo de pedidos.',404);
 state.orderGroups=groups.filter(g=>g.id!==Number(id));
 return {id:Number(id),rows:existing.rows,ungrouped:true};
}
export function bundleTotals(members){
 return {count:members.length,quantity:members.reduce((s,o)=>s+number(o.quantity),0),
  gross:members.reduce((s,o)=>s+number(o.gross),0),
  grams:members.reduce((s,o)=>s+number(o.totalGrams),0),
  estimatedProfit:members.reduce((s,o)=>s+number(o.profitAfterPackaging??o.profit),0),
  paid:members.some(o=>o.paidAmount===null)?null:members.reduce((s,o)=>s+number(o.paidAmount),0),
  balance:members.some(o=>o.balance===null)?null:members.reduce((s,o)=>s+number(o.balance),0)};
}
