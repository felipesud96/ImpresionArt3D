// Registro auxiliar privado. El usuario lo activa expresamente desde Configuración.
// No modifica las columnas existentes del Catálogo, Ventas, Compras ni Filamento.
import {randomUUID} from 'node:crypto';
import {sheets, writeCells} from './google.js';
import {monthKeyOfIndex,monthKeyOf} from './months.js';

export const APP_SHEET='PiVe App';
const quoted="'PiVe App'";
const MAX_ROWS=3000;
const monthKey=(day)=>String(day||'').slice(0,7);
export const monthOfIndex=monthKeyOfIndex;

function normalize(row){
  const [type,id,date,raw,amount,month]=row;
  if(!type||!id)return null;
  let data={};try{data=typeof raw==='string'?JSON.parse(raw):{}}catch{}
  return {type:String(type),id:String(id),date:String(date||''),data,amount:Number(amount)||0,month:String(month||monthKey(date))};
}

export async function readExtraEntries(){
  try{
    const x=await sheets(`/values/${encodeURIComponent(`${quoted}!A1:F${MAX_ROWS}`)}?valueRenderOption=UNFORMATTED_VALUE`);
    const rows=x.values||[];
    return {enabled:rows[0]?.[0]==='Tipo',entries:rows.slice(1).map(normalize).filter(Boolean)};
  }catch(e){
    if(e.status===400 && /Unable to parse range|does not exist|not found|unknown/i.test(e.message))return {enabled:false,entries:[]};
    throw e;
  }
}

export async function appendExtra(type,data,{id=randomUUID(),date,amount=0}={}){
  const day=String(date||new Date().toISOString().slice(0,10));
  const sheet=await readExtraEntries();
  if(!sheet.enabled)throw Object.assign(new Error('Activa el registro auxiliar desde Configuración.'),{status:409});
  if(sheet.entries.length+2>=MAX_ROWS)throw Object.assign(new Error('El registro adicional llegó a su límite; exporta un respaldo.'),{status:409});
  const row=[type,String(id),day,JSON.stringify(data),Number(amount)||0,monthKey(day)];
  await sheets(`/values/${encodeURIComponent(`${quoted}!A:F`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{
    method:'POST',body:JSON.stringify({values:[row]})
  });
  return normalize(row);
}

function sourceFormula(type,col){
  return `=SUMIFS(${quoted}!$E$2:$E$${MAX_ROWS};${quoted}!$A$2:$A$${MAX_ROWS};"${type}";${quoted}!$F$2:$F$${MAX_ROWS};TEXT(${col}$5;"yyyy-mm"))`;
}

export async function setupExtras(months){
  const metadata=await sheets('?fields=sheets.properties(sheetId,title,hidden)');
  const found=(metadata.sheets||[]).find(s=>s.properties?.title===APP_SHEET);
  const existing=await readExtraEntries();
  if(existing.enabled)return {enabled:true,alreadyEnabled:true,imported:0};
  if(found)throw Object.assign(new Error('Existe una pestaña PiVe App con un formato distinto; no se modificará automáticamente.'),{status:409});
  await sheets(':batchUpdate',{method:'POST',body:JSON.stringify({requests:[{addSheet:{properties:{title:APP_SHEET,hidden:true,gridProperties:{rowCount:MAX_ROWS,columnCount:6}}}}]})});
  const rows=[['Tipo','ID','Fecha','Datos (JSON)','Monto CLP','Mes']];
  let imported=0;
  for(let i=0;i<Math.min(months.length,12);i++){
    const m=months[i],day=monthOfIndex(i)+'-01';
    if(Number(m.saved)){
      rows.push(['saving',`import-saved-${i}`,day,JSON.stringify({kind:Number(m.saved)>=0?'Depósito':'Retiro',note:'Importado del ahorro mensual original'}),Number(m.saved),monthKey(day)]);imported++;
    }
    if(Number(m.expenses)>0){
      rows.push(['expense',`import-expense-${i}`,day,JSON.stringify({note:'Importado de Otros gastos de la planilla'}),Number(m.expenses),monthKey(day)]);imported++;
    }
  }
  await sheets(`/values/${encodeURIComponent(`${quoted}!A1:F${rows.length}`)}?valueInputOption=RAW`,{method:'PUT',body:JSON.stringify({values:rows})});
  const cols='CDEFGHIJKLMN'.split('');
  const writes=cols.flatMap(col=>[
    {range:`'Estado de Resultado'!${col}9`,values:[[sourceFormula('expense',col)]]},
    {range:`'Estado de Resultado'!${col}15`,values:[[sourceFormula('saving',col)]]}
  ]);
  // El ahorro mensual puede ser negativo si hubo retiros mayores que los depósitos de ese mes.
  const finance=(metadata.sheets||[]).find(s=>s.properties?.title==='Estado de Resultado');
  if(finance){
    await sheets(':batchUpdate',{method:'POST',body:JSON.stringify({requests:[
      {setDataValidation:{range:{sheetId:finance.properties.sheetId,startRowIndex:14,endRowIndex:15,startColumnIndex:2,endColumnIndex:14},rule:null}}
    ]})});
  }
  await writeCells(writes);
  return {enabled:true,alreadyEnabled:false,imported};
}

export function enhanceSnapshot(base,source){
  const extras=source||{enabled:false,entries:[]};
  const entries=extras.entries||[];
  const metadata=new Map();const thresholds=new Map();const payments=[];const savings=[];const expenses=[];
  for(const record of entries){
    if(record.type==='order')metadata.set(record.id,record.data);
    if(record.type==='threshold')thresholds.set(record.id,record.data.grams);
    if(record.type==='payment')payments.push(record);
    if(record.type==='saving')savings.push(record);
    if(record.type==='expense')expenses.push(record);
  }
  let anyUnknownPayment=false;
  const sales=base.sales.map(order=>{
    const own=payments.filter(p=>Number(p.data.orderRow)===order.row);
    const paid=own.length?own.reduce((a,p)=>a+p.amount,0):order.payment==='Pagado'?order.gross:order.payment==='Abono'?null:0;
    if(paid===null)anyUnknownPayment=true;
    return {...order,...metadata.get(String(order.row)),paidAmount:paid,
      balance:paid===null?null:Math.max(0,order.gross-paid),
      paymentInferred:!own.length&&order.payment==='Pagado'};
  });
  const inventory=base.inventory.map(item=>({...item,
    minimum:thresholds.has(item.color)?Number(thresholds.get(item.color)):200,
    needsRestock:item.available<(thresholds.has(item.color)?Number(thresholds.get(item.color)):200)
  }));
  let cashByMonth={};for(const pay of payments){cashByMonth[pay.month]=(cashByMonth[pay.month]||0)+pay.amount;}
  for(const order of sales){if(order.paymentInferred&&order.status!=='Cancelado'){
    const d=String(order.date||''),key=/^\d{2}\/\d{2}\/\d{4}$/.test(d)?`${d.slice(6)}-${d.slice(3,5)}`:d.slice(0,7);
    cashByMonth[key]=(cashByMonth[key]||0)+order.gross;
  }}
  const months=base.months.map(m=>({...m}));
  if(base.mode==='demo'&&extras.enabled){
    // El motor de demo no tiene fórmulas Sheets: recalcular solo los movimientos agregados.
    for(const m of months){const key=monthKeyOf(m)||monthOfIndex(m.index);const ex=expenses.filter(x=>x.month===key).reduce((a,x)=>a+x.amount,0);
      const sv=savings.filter(x=>x.month===key).reduce((a,x)=>a+x.amount,0);
      m.expenses+=ex;m.saved+=sv;m.profit-=ex;m.tithe=Math.round(Math.max(0,m.profit)*base.settings.tithePercent);
      m.afterTithe=m.profit-m.tithe;
    }
  }
  const goal={...base.goal};
  if(extras.enabled){
    goal.actualSaved=goal.initialSaved+savings.reduce((a,x)=>a+x.amount,0)+(base.mode==='demo'?base.months.reduce((a,m)=>a+(m.saved||0),0):0);
    goal.left=Math.max(0,goal.price-goal.actualSaved);
    goal.progress=goal.price?Math.min(1,goal.actualSaved/goal.price):0;
    goal.monthsLeft=goal.left===0?0:goal.monthlySavings>0?Math.ceil(goal.left/goal.monthlySavings):'Sin proyección';
  }
  return {...base,sales,inventory,months,goal,
    extras:{enabled:extras.enabled,payments,savings,expenses,unknownPartialPayments:anyUnknownPayment,cashByMonth},
    features:{extraStorage:extras.enabled}}
}
