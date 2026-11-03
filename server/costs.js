// Referencias de costo por pedido: no se cambian por compras posteriores.
// NO reemplaza la contabilidad ni las fórmulas históricas de Sheets.
import {sheets} from './google.js';
const NAME='PiVe Costos',Q="'PiVe Costos'",MAX=1200;
const HEADER=['Fila de venta','Fecha','Código','Costo de producción','Ganancia antes de empaque','IVA venta','Total venta','Colores y cantidades (JSON)','Registrado'];
export async function readFrozenCosts(){
 try{
  const data=await sheets('/values/'+encodeURIComponent(Q+'!A1:I'+MAX)+'?valueRenderOption=UNFORMATTED_VALUE');
  const values=data.values||[];
  return {enabled:values[0]?.[0]===HEADER[0],entries:values.slice(1).map((v,i)=>({
   row:i+2,saleRow:Number(v[0]),date:String(v[1]||''),code:String(v[2]||''),cost:Number(v[3]),profit:Number(v[4]),
   vat:Number(v[5]),gross:Number(v[6]),colors:String(v[7]||''),recordedAt:String(v[8]||'')
  })).filter(x=>Number.isInteger(x.saleRow)&&x.saleRow>=6)};
 }catch(e){
  if(e.status===400&&/Unable to parse range|does not exist|not found|unknown/i.test(e.message))return {enabled:false,entries:[]};
  throw e;
 }
}
async function ensure(){
 const current=await readFrozenCosts();if(current.enabled)return current;
 const meta=await sheets('?fields=sheets.properties(sheetId,title)');
 if((meta.sheets||[]).some(x=>x.properties?.title===NAME))
  throw Object.assign(new Error('Ya existe PiVe Costos con un formato distinto.'),{status:409});
 await sheets(':batchUpdate',{method:'POST',body:JSON.stringify({requests:[{addSheet:{properties:{title:NAME,hidden:true,gridProperties:{rowCount:MAX,columnCount:9}}}}]})});
 await sheets('/values/'+encodeURIComponent(Q+'!A1:I1')+'?valueInputOption=RAW',
  {method:'PUT',body:JSON.stringify({values:[HEADER]})});
 return {enabled:true,entries:[]};
}
export function freezeCost({saleRow,date,code,cost,profit,vat,gross,colors}){
 return {saleRow,date,code,cost:Math.round(Number(cost)*100)/100,
  profit:Math.round(Number(profit)*100)/100,vat:Number(vat)||0,gross:Number(gross)||0,
  colors:JSON.stringify(colors||[]),recordedAt:new Date().toISOString()};
}
export async function saveFrozenCost(entry){
 const current=await ensure();
 const old=current.entries.find(x=>x.saleRow===entry.saleRow);
 if(old) return {row:old.row,alreadyFrozen:true};
 const values=[[entry.saleRow,entry.date,entry.code,entry.cost,entry.profit,entry.vat,entry.gross,entry.colors,entry.recordedAt]];
 return sheets('/values/'+encodeURIComponent(Q+'!A:I')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',
  {method:'POST',body:JSON.stringify({values})});
}
export function withFrozenCosts(state,source){
 const map=new Map((source?.entries||[]).map(x=>[x.saleRow,x]));
 const sales=state.sales.map(o=>{
  const frozen=map.get(o.row);
  if(!frozen||frozen.code.toUpperCase()!==String(o.code).toUpperCase()||o.status==='Cancelado')
   return {...o,costFrozen:false};
  return {...o,costFrozen:true,productionCostFrozen:frozen.cost,profitLocked:frozen.profit,costRecordedAt:frozen.recordedAt};
 });
 return {...state,sales,features:{...(state.features||{}),historicalCostSnapshots:Boolean(source?.enabled)}};
}
