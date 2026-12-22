// Categorías de los gastos del negocio (sirven para ver en qué se va la plata).
export const BUSINESS_EXPENSE_CATEGORIES=['Publicidad','Transporte y envíos','Luz y servicios','Arriendo','Software y suscripciones','Herramientas y repuestos','Impuestos y patentes','Otros'];

const clean=c=>BUSINESS_EXPENSE_CATEGORIES.includes(c)?c:'Otros';
// Gastos por categoría de un mes (monthId «2026-12») o, sin mes, todos hasta el mes indicado.
export function expensesByCategory(expenses,monthId,uptoId){
  const totals=new Map();
  for(const e of expenses||[]){
    const m=String(e.month||String(e.date||'').slice(0,7));
    if(monthId?m!==monthId:(uptoId&&m>uptoId))continue;
    const c=clean(e.data?.category);totals.set(c,(totals.get(c)||0)+(Number(e.amount)||0));
  }
  return [...totals].map(([category,amount])=>({category,amount})).sort((a,b)=>b.amount-a.amount);
}
// Gastos fijos activos que aún no se registraron este mes.
export function pendingRecurring(templates,todayId){
  return (templates||[]).filter(t=>t.active!==false&&String(t.lastMonth||'')<todayId);
}
