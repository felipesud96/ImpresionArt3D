// Inventario independiente de empaques. Cada unidad comprada se reconoce como
// inventario; el costo de venta se estima cuando se asigna a un pedido.
import {sheets} from './google.js';
import {randomUUID} from 'node:crypto';

const TAB='PiVe Empaques',Q="'PiVe Empaques'",LIMIT=5000;
const HEADER=['Tipo','ID','Fecha','Código empaque','Cantidad','Costo unitario','Datos JSON','Estado'];
export function parsePackagingRow(row,index){
 const [type,id,date,code,quantity,unitCost,raw,status]=row;
 if(!type||!id)return null;
 let data={};try{data=raw?JSON.parse(String(raw)):{}}catch{}
 return {row:index+2,type:String(type),id:String(id),date:String(date||''),code:String(code||''),
  quantity:Number(quantity)||0,unitCost:Number(unitCost)||0,data,status:String(status||'')};
}
export async function readPackaging(){
 try{
  const response=await sheets('/values/'+encodeURIComponent(Q+'!A1:H'+LIMIT)+'?valueRenderOption=UNFORMATTED_VALUE');
  const rows=response.values||[];
  return {enabled:rows[0]?.[0]==='Tipo',records:rows.slice(1).map(parsePackagingRow).filter(Boolean)};
 }catch(e){
  if(e.status===400&&/Unable to parse range|does not exist|not found|unknown/i.test(e.message))return {enabled:false,records:[]};
  throw e;
 }
}
async function ensurePackaging(){
 const existing=await readPackaging();if(existing.enabled)return existing;
 const meta=await sheets('?fields=sheets.properties(sheetId,title)');
 if((meta.sheets||[]).some(s=>s.properties?.title===TAB))throw Object.assign(new Error('PiVe Empaques existe pero su estructura no coincide.'),{status:409});
 await sheets(':batchUpdate',{method:'POST',body:JSON.stringify({requests:[{addSheet:{properties:{title:TAB,hidden:true,gridProperties:{rowCount:LIMIT,columnCount:8}}}}]})});
 await sheets('/values/'+encodeURIComponent(Q+'!A1:H1')+'?valueInputOption=RAW',{method:'PUT',body:JSON.stringify({values:[HEADER]})});
 return {enabled:true,records:[]};
}
export function packagingRecord(type,{id=randomUUID(),date='',code='',quantity=0,unitCost=0,data={},status=''}={}){
 return {type,id,date,code,quantity,unitCost,data,status};
}
function toCells(r){return [r.type,r.id,r.date,r.code,r.quantity||0,r.unitCost||0,JSON.stringify(r.data||{}),r.status||'']}
export async function writePackagingRecord(record,replaceRow=null){
 const source=await ensurePackaging();
 const target=replaceRow||source.records.find(r=>r.type===record.type&&r.id===record.id)?.row;
 if(target){
  await sheets('/values/'+encodeURIComponent(Q+'!A'+target+':H'+target)+'?valueInputOption=RAW',{method:'PUT',body:JSON.stringify({values:[toCells(record)]})});
  return {...record,row:target};
 }
 const r=await sheets('/values/'+encodeURIComponent(Q+'!A:H')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',
  {method:'POST',body:JSON.stringify({values:[toCells(record)]})});
 return {...record,updatedRange:r.updates?.updatedRange||''};
}
const stamp=date=>{const x=String(date||'');return /^\d{2}\/\d{2}\/\d{4}$/.test(x)?x.slice(6)+'-'+x.slice(3,5)+'-'+x.slice(0,2):x.slice(0,10)};
const money=x=>Math.round((Number(x)||0)*100)/100;
export function withPackaging(state,source){
 const records=source?.records||[];
 const items=records.filter(x=>x.type==='ITEM').map(x=>({
  code:x.code,name:String(x.data?.name||x.code),minimum:Number(x.data?.minimum)||0,initial:x.quantity,
  initialUnitCost:x.unitCost,active:x.status!=='Inactivo',purchased:0,receivedCost:0,
  receipts:0,reserved:0,used:0,physical:0,available:0,unitCost:0,status:'OK'
 }));
 const map=new Map(items.map(i=>[i.code,i]));
 const purchases=[];
 for(const x of records.filter(r=>r.type==='PURCHASE')){
  const item=map.get(x.code),received=x.status==='Recibido';
  if(item&&received){item.purchased+=x.quantity;item.receivedCost+=x.quantity*x.unitCost;item.receipts++;}
  purchases.push({id:x.id,row:x.row,code:x.code,name:item?.name||x.code,date:x.date,quantity:x.quantity,
   total:money(x.quantity*x.unitCost),unitCost:x.unitCost,received,supplier:String(x.data?.supplier||''),note:String(x.data?.note||'')});
 }
 for(const item of items){
  const count=item.initial+item.purchased;
  item.unitCost=count>0?money((item.initial*item.initialUnitCost+item.receivedCost)/count):0;
 }
 const assignments=new Map();
 for(const r of records.filter(r=>r.type==='ORDER'))assignments.set(String(r.id).replace(/^PED-/,''),
  {row:r.row,lines:Array.isArray(r.data?.lines)?r.data.lines:[]});
 const sales=(state.sales||[]).map(order=>{
  const a=assignments.get(String(order.row)),lines=a?.lines||[];
  const active=order.status!=='Cancelado';
  const cost=active?money(lines.reduce((acc,l)=>acc+Number(l.quantity||0)*Number(l.unitCost||0),0)):0;
  if(active){
   for(const l of lines){
    const item=map.get(String(l.code));if(!item)continue;
    if(['Por entregar','Entregado'].includes(order.status))item.used+=Number(l.quantity)||0;
    else item.reserved+=Number(l.quantity)||0;
   }
  }
  const profitAfterPackaging=money((Number(order.profitLocked??order.profit)||0)-cost);
  const titheAfterPackaging=Math.round(Math.max(0,profitAfterPackaging)*(state.settings?.tithePercent||.1));
  return {...order,packaging:lines,packagingCost:cost,profitAfterPackaging,
   titheAfterPackaging,packagingAdjustment:(Number(order.profit)||0)-profitAfterPackaging};
 });
 for(const item of items){
  item.physical=item.initial+item.purchased-item.used;
  item.available=item.physical-item.reserved;
  item.status=item.available<0?'FALTANTE':item.available<item.minimum?'STOCK BAJO':'OK';
 }
 const months=(state.months||[]).map(m=>({...m,packagingCost:0,profitAfterPackaging:m.profit,
  titheAfterPackaging:m.tithe,afterTitheAfterPackaging:m.afterTithe,frozenCostAdjustment:0}));
 for(const order of sales){
  const orderMonth=stamp(order.date).slice(0,7);
  const idx=months.findIndex(m=>{
   const d=new Date(Date.UTC(2026,10+m.index,1));return d.toISOString().slice(0,7)===orderMonth;
  });
  if(idx>=0){months[idx].packagingCost+=order.packagingCost;if(order.costFrozen&&order.status!=='Cancelado')months[idx].frozenCostAdjustment+=Number(order.profitLocked||0)-Number(order.profit||0);}
 }
 for(const m of months){
  m.profitAfterPackaging=money((Number(m.profit)||0)+m.frozenCostAdjustment-m.packagingCost);
  m.titheAfterPackaging=Math.round(Math.max(0,m.profitAfterPackaging)*(state.settings?.tithePercent||.1));
  m.afterTitheAfterPackaging=money(m.profitAfterPackaging-m.titheAfterPackaging);
 }
 return {...state,sales,months,packaging:{enabled:Boolean(source?.enabled),items,
  purchases:purchases.reverse(),assignments:[...assignments.entries()].map(([orderRow,v])=>({orderRow:Number(orderRow),...v})),
  totalAvailable:items.reduce((a,i)=>a+Math.max(0,i.available),0),
  lowStock:items.filter(i=>i.status!=='OK').length},
  features:{...(state.features||{}),packaging:Boolean(source?.enabled)}};
}
