// Auditoría sin datos personales: compara cantidades y montos, nunca nombres de clientes.
const sum=(items,key)=>Math.round((items||[]).reduce((acc,x)=>acc+(Number(x[key])||0),0)*100)/100;
const num=value=>Number(value)||0;
export function migrationSummary(state){
 const sales=state.sales||[],products=state.products||[];
 return {
  products:products.length, variants:products.filter(p=>p.isVariant).length,
  orders:sales.length, purchases:(state.purchases||[]).length,
  filamentColors:(state.inventory||[]).length,
  packagingItems:(state.packaging?.items||[]).length,
  packagingPurchases:(state.packaging?.purchases||[]).length,
  packagingAssignments:(state.packaging?.assignments||[]).length,
  months:(state.months||[]).length,
  extraPayments:(state.extras?.payments||[]).length,
  extraSavings:(state.extras?.savings||[]).length,
  extraExpenses:(state.extras?.expenses||[]).length,
  wasteLogs:(state.wasteLogs||[]).length,
  salesGrossClp:sum(sales,'gross'),
  paymentsClp:sum(state.extras?.payments,'amount'),
  filamentAvailableGrams:sum(state.inventory,'available'),
  packagingAvailableUnits:sum(state.packaging?.items,'available'),
  savedClp:num(state.goal?.actualSaved)
 };
}
export function compareMigration(source,destination){
 const a=migrationSummary(source),b=migrationSummary(destination);
 return {source:a,destination:b,matches:Object.keys(a).every(key=>a[key]===b[key]),
  discrepancies:Object.keys(a).filter(key=>a[key]!==b[key]).map(key=>({field:key,source:a[key],destination:b[key]}))};
}
