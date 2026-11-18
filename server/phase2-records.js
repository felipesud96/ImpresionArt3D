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

/**
 * Confirmación rápida de TODO el pedido a partir de los valores ya congelados
 * en su ficha. No equivale a una medición independiente de la impresora.
 * No añade costo real ni vuelve a descontar filamento o insumos del inventario.
 */
export function confirmProductionAccordingToPlan(data,input={}){
 const row=Number(input.orderRow);
 if(!Number.isSafeInteger(row)||row<1)error('Selecciona un pedido válido.');
 const key=String(input.requestKey||'').trim();
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(key))error('Identificador de confirmación inválido.');
 const previous=(data.productionObservations||[]).find(x=>x.requestKey===key);
 if(previous){
  if(previous.orderRow!==row||previous.source!=='slicer-confirmed')
   error('Esta confirmación corresponde a otro registro.',409);
  return previous; // Reintento seguro después de un timeout.
 }
 const order=(data.state?.sales||[]).find(x=>Number(x.row)===row);
 if(!order)error('Pedido no encontrado.',404);
 if(order.status==='Cancelado')error('No puedes confirmar un pedido cancelado.',409);
 if((data.productionObservations||[]).some(x=>Number(x.orderRow)===row))
  error('Este pedido ya tiene registros de producción. Usa «Registrar producción» para evitar duplicar horas o gramos.',409);
 const ticket=productionTicket(order,data.lockedCosts?.[row]||null,[]);
 if(!Number.isFinite(ticket.estimatedHours)||ticket.estimatedHours<=0||
    !Number.isFinite(ticket.estimatedGrams)||ticket.estimatedGrams<=0)
  error('Este pedido no tiene tiempo y gramos previstos completos. Registra los valores manualmente.',409);
 if(ticket.estimatedHours>10000||ticket.estimatedGrams>1000000)
  error('La ficha supera los límites de tiempo o material. Revísala antes de confirmar.',409);
 const date=new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'
 }).format(new Date());
 const entry=recordProductionObservation(data,{
  orderRow:row,requestKey:key,date,
  actualHours:ticket.estimatedHours,actualGrams:ticket.estimatedGrams,
  failedUnits:0,actualCost:null,
  note:'Confirmado según los valores de la ficha del laminador.'
 });
 entry.source='slicer-confirmed';
 entry.estimatedHoursAtConfirmation=ticket.estimatedHours;
 entry.estimatedGramsAtConfirmation=ticket.estimatedGrams;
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
