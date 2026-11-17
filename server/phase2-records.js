// Escrituras de la fase 2. Los registros son informativos: NO descuentan
// inventario, NO crean pagos y NO recalculan ventas ya confirmadas.
import {randomUUID} from 'node:crypto';
import {isoDay,productionTicket} from '../public/phase2-operations.js';
const error=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const finite=(x,label,max=1e9,{allowZero=true}={})=>{
 if(x===undefined||x===null||x===''||!Number.isFinite(Number(x))||Number(x)<0||(!allowZero&&Number(x)===0)||Number(x)>max)
  error('Revisa '+label+'.');
 return Number(x);
};
const dateOk=value=>{
 const day=isoDay(value);
 if(!day)error('Fecha inválida.');
 const parsed=new Date(day+'T12:00:00Z');
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day)
  error('Fecha inválida.');
 return day;
};
export function recordProductionObservation(data,input={}){
 const row=Number(input.orderRow);
 if(!Number.isSafeInteger(row)||row<1)error('Selecciona un pedido válido.');
 const sale=(data.state?.sales||[]).find(o=>Number(o.row)===row);
 if(!sale)error('Pedido no encontrado.',404);
 if(sale.status==='Cancelado')error('No se pueden agregar registros a pedidos cancelados.',409);
 const requestKey=String(input.requestKey||'').trim();
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(requestKey))
  error('Identificador de registro inválido.');
 data.productionObservations||=[];
 const prior=data.productionObservations.find(x=>x.requestKey===requestKey);
 if(prior){
  if(prior.orderRow!==row)error('Ese registro pertenece a otro pedido.',409);
  return prior; // Idempotencia: reintentos no duplican horas ni costos.
 }
 const date=dateOk(input.date);
 const actualHours=finite(input.actualHours,'horas reales',10000);
 const actualGrams=finite(input.actualGrams,'gramos utilizados',1000000);
 const failedUnits=finite(input.failedUnits,'unidades fallidas',10000);
 if(!Number.isSafeInteger(failedUnits))error('Unidades fallidas debe ser entero.');
 const hasRealCost=input.actualCost!==undefined&&input.actualCost!==null&&input.actualCost!=='';
 const actualCost=hasRealCost?finite(input.actualCost,'costo real total',1e9):null;
 if(!actualHours&&!actualGrams&&!failedUnits&&actualCost===null)
  error('Registra horas, gramos, fallas o un costo real.');
 const note=String(input.note||'').trim();
 if(note.length>300)error('La observación admite hasta 300 caracteres.');
 const entry={
  id:randomUUID(),requestKey,orderRow:row,date,
  actualHours,actualGrams,failedUnits,actualCost,
  note,createdAt:new Date().toISOString()
 };
 data.productionObservations.push(entry);
 return entry;
}
export function productionSummaryFor(data){
 // Agrupar una sola vez: miles de pedidos no deben multiplicar el recorrido
 // sobre toda la bitácora por cada tarjeta del tablero.
 const byOrder=new Map();
 for(const entry of data.productionObservations||[]){
  const row=Number(entry.orderRow);
  if(!byOrder.has(row))byOrder.set(row,[]);
  byOrder.get(row).push(entry);
 }
 return (data.state?.sales||[]).filter(o=>o.status!=='Cancelado').map(order=>
  productionTicket(order,data.lockedCosts?.[order.row]||null,byOrder.get(Number(order.row))||[])
 );
}
