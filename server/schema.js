// Referencias exactas verificadas en PiVe_mejorado (noviembre 2026).
// Este módulo solo lee datos de usuario y escribe celdas de entrada; nunca modifica fórmulas.
export const SHEETS = {
  catalog: 'Catálogo', orders: 'Ventas', purchases: 'Compras',
  inventory: 'Filamento', finance: 'Estado de Resultado', parameters: 'Parámetros'
};
export const READ_RANGES = [
  "'Catálogo'!B5:Y205", "'Ventas'!B5:AI205", "'Compras'!B5:AD205",
  "'Filamento'!H2:U60", "'Filamento'!B6:G206",
  "'Estado de Resultado'!B5:O19", "'Estado de Resultado'!B25:D38",
  "'Parámetros'!B6:C13"
];
const n = v => Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : 0;
const s = v => v == null ? '' : String(v);
const cell = (row, index) => row?.[index] ?? '';
const headerRows = (valueRange, startRow=5) => (valueRange?.values ?? []).slice(1).map((cells, i) => ({ cells, row: startRow + i + 1 }));

export function parseSnapshot(valueRanges) {
  const [cat, orders, purchases, stock, waste, pnl, goal, params] = valueRanges;
  const products = headerRows(cat).filter(({cells:r})=>s(cell(r,0))).map(({cells:r,row}) => ({
    row, code:s(cell(r,0)), name:s(cell(r,1)), dimensions:s(cell(r,2)),
    colors:[[3,4],[5,6],[7,8]].map(([c,g])=>({color:s(cell(r,c)), grams:n(cell(r,g))})).filter(o=>o.color||o.grams),
    grams:n(cell(r,9)), hours:n(cell(r,10)), magnets:n(cell(r,11)), extras:n(cell(r,12)),
    filamentCost:n(cell(r,13)), unitCost:n(cell(r,16)), price:n(cell(r,17)),
    profit:n(cell(r,18)), margin:n(cell(r,19)), review:s(cell(r,20))
  }));
  const sales = headerRows(orders).filter(({cells:r})=>s(cell(r,4))).map(({cells:r,row}) => ({
    row, date:s(cell(r,2)), client:s(cell(r,3)), code:s(cell(r,4)),
    product:s(cell(r,5)), detail:s(cell(r,6)), quantity:n(cell(r,7)),
    price:n(cell(r,8)), gross:n(cell(r,9)), boleta:s(cell(r,10)),
    iva:n(cell(r,12)), net:n(cell(r,13)), unitCost:n(cell(r,14)),
    cost:n(cell(r,15)), profit:n(cell(r,16)), margin:n(cell(r,17)),
    payment:s(cell(r,18)), status:s(cell(r,19)),
    colors:[[20,21],[22,23],[24,25]].map(([c,g])=>({color:s(cell(r,c)),grams:n(cell(r,g))})).filter(o=>o.color||o.grams),
    totalGrams:n(cell(r,26)), stockAlert:s(cell(r,27)), tithe:n(cell(r,29)),
    titheDone:s(cell(r,30))==='Sí', tithePending:n(cell(r,31))
  }));
  const buys = headerRows(purchases).filter(({cells:r})=>s(cell(r,1))).map(({cells:r,row}) => ({
    row, date:s(cell(r,1)), supplier:s(cell(r,2)), description:s(cell(r,3)),
    category:s(cell(r,4)), color:s(cell(r,5)), received:s(cell(r,6))==='Sí',
    rolls:n(cell(r,7)), gramsPerRoll:n(cell(r,8)), grams:n(cell(r,9)),
    total:n(cell(r,10)), pricePerGram:n(cell(r,11)), boleta:s(cell(r,13)),
    quotas:n(cell(r,16)), firstQuota:s(cell(r,17)), surcharge:n(cell(r,18)),
    paidQuotas:n(cell(r,21)), quotaBalance:n(cell(r,22))
  }));
  const inventory = (stock?.values ?? []).slice(1).map((r,i)=>({row:i+3,
    color:s(cell(r,0)), initial:n(cell(r,1)), purchases:n(cell(r,2)),
    reserved:n(cell(r,3)), printed:n(cell(r,4)), waste:n(cell(r,5)),
    physical:n(cell(r,6)), available:n(cell(r,7)), status:s(cell(r,8)),
    toBuy:n(cell(r,9)), costPerGram:n(cell(r,10))
  })).filter(r=>r.color);
  const wasteLogs = (waste?.values ?? []).slice(1).map((r,i)=>({row:i+7,
    date:s(cell(r,0)), color:s(cell(r,1)), reason:s(cell(r,2)), grams:n(cell(r,3)),
    notes:s(cell(r,4)), cost:n(cell(r,5))
  })).filter(r=>r.date && r.color);
  const p = (pnl?.values ?? []);
  const months = Array.from({length:12},(_,i)=>({
    key:s(cell(p[0],i+1)), index:i, sales:n(cell(p[1],i+1)), vat:n(cell(p[2],i+1)),
    production:n(cell(p[3],i+1)), expenses:n(cell(p[4],i+1)),
    waste:n(cell(p[5],i+1)), profit:n(cell(p[6],i+1)),
    tithe:n(cell(p[7],i+1)), afterTithe:n(cell(p[8],i+1)),
    suggestedSavings:n(cell(p[9],i+1)), saved:n(cell(p[10],i+1)),
    liabilities:n(cell(p[11],i+1)), profitability:n(cell(p[12],i+1)),
    minUnits:n(cell(p[13],i+1)), minSales:n(cell(p[14],i+1))
  }));
  const g=goal?.values ?? [];
  const goalData={
    percent:n(cell(g[1],1))||.10, machine:s(cell(g[2],1)), price:n(cell(g[3],1)),
    initialSaved:n(cell(g[4],1)), actualSaved:n(cell(g[6],1)), left:n(cell(g[7],1)),
    estimatedMonthlySales:n(cell(g[8],1)), monthlySavings:n(cell(g[9],1)),
    monthsLeft:cell(g[10],1), eta:s(cell(g[11],1)), progress:n(cell(g[12],1)),
    status:s(cell(g[13],1))
  };
  const paramsRows=params?.values??[];
  const settings={tithePercent:n(cell(paramsRows[7],1))||.1, iva:n(cell(paramsRows[6],1))||.19};
  return {products,sales,purchases:buys,inventory,wasteLogs,months,goal:goalData,settings};
}

export function findEmptyRow(existing, start=6, end=205) {
  const occupied=new Set(existing.map(x=>x.row));
  for(let i=start;i<=end;i++)if(!occupied.has(i))return i;
  throw Object.assign(new Error('Se agotaron las filas disponibles (hasta 205).'),{status:409});
}
export function requireNumber(v,name,{allowZero=false,max=100000000}={}) {
  const num=Number(v);if(!Number.isFinite(num) || (allowZero?num<0:num<=0) || num>max)
    throw Object.assign(new Error(`Revisa ${name}: número inválido.`),{status:400});
  return num;
}
export const fmtDate = input => {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(input||''))) throw Object.assign(new Error('Ingresa una fecha válida.'),{status:400});
  const [y,m,d]=input.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,d));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)throw Object.assign(new Error('Fecha inválida.'),{status:400});
  return `${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${y}`;
};
export const ensureText = (val,name,max=120,required=true) => {
  const txt=String(val??'').trim();if(txt.length>max||required&&!txt)throw Object.assign(new Error(`Revisa ${name}.`),{status:400});
  return txt;
};
export const safeChoice=(value,choices,name)=>{
  if(!choices.includes(value))throw Object.assign(new Error(`${name} no válido.`),{status:400});return value;
};
export const colName = index => {
  let n=index+1,res='';while(n>0){n--;res=String.fromCharCode(65+n%26)+res;n=Math.floor(n/26);}return res;
};
export function cellWrites(sheet,row,entries){
  // entries: {A: value, B: value} — siempre celdas de ingreso, jamás fórmulas
  return Object.entries(entries).map(([col,value])=>({range:`'${sheet}'!${col}${row}`,values:[[value??'']]}));
}
