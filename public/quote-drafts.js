// Cotizaciones guardadas. No representan ventas y nunca reservan inventario.
export const QUOTE_STATUSES=['Borrador','Enviada','Aceptada','Rechazada'];
export function quoteDraftValidate(input,{now=new Date().toISOString(),id=''}={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Cotización inválida.');
 const text=(name,max)=>String(input[name]||'').trim().slice(0,max);
 const status=String(input.status||'Borrador');
 if(!QUOTE_STATUSES.includes(status))throw Error('Estado de cotización no válido.');
 const code=text('code',80);
 const customer=text('customer',150);
 const quantity=Number(input.quantity);
 const unitPrice=Number(input.price);
 const photoUnits=Number(input.photoUnits||0);
 if(!code||!customer)throw Error('Indica un producto y el nombre del cliente.');
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>10000)throw Error('Cantidad de cotización inválida.');
 if(!Number.isFinite(unitPrice)||unitPrice<0||unitPrice>1e9)throw Error('Precio de cotización inválido.');
 if(!Number.isSafeInteger(photoUnits)||photoUnits<0||photoUnits>quantity)throw Error('Cantidad de fotografías no válida.');
 const quoteDate=text('quoteDate',10),delivery=text('delivery',80);
 if(quoteDate&&!/^\d{4}-\d{2}-\d{2}$/.test(quoteDate))throw Error('Fecha de cotización inválida.');
 if(delivery&&!/^\d{4}-\d{2}-\d{2}$/.test(delivery))throw Error('Fecha de entrega inválida.');
 const existingId=id||text('id',100);
 if(existingId&&!/^[a-zA-Z0-9_-]{1,100}$/.test(existingId))throw Error('Identificador de cotización inválido.');
 const colors=Array.isArray(input.colors)?input.colors.slice(0,3).map(v=>String(v||'').slice(0,100)):[];
 const original=Number(input.total);
 const total=input.total===null||input.total===undefined||input.total===''?null:Number.isFinite(original)&&original>=0?Math.round(original):null;
 return {
  id:existingId||'Q-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),
  customer,phone:text('phone',40),code,productName:text('productName',150),
  quantity,price:unitPrice,colors,
  photoUnits,photoMode:photoUnits?'yes':'no',photoUnitPrice:Math.max(0,Number(input.photoUnitPrice)||0),
  boleta:text('boleta',10)||'No',packCode:text('packCode',80),
  packQty:Math.max(0,Number(input.packQty)||0),
  targetMarginPct:Math.max(0,Math.min(94,Number(input.targetMarginPct)||35)),
  hoursPerDay:Math.max(.5,Math.min(24,Number(input.hoursPerDay)||10)),
  notes:text('notes',1000),delivery:text('delivery',80),quoteDate:text('quoteDate',10),
  thanksText:text('thanksText',48)||'Gracias por cotizar con nosotros',
  paymentText:text('paymentText',90)||'Puedes confirmar tu pedido con abono o con el pago total.',
  total,status,createdAt:String(input.createdAt||now),updatedAt:now,
  acceptedOrderRow:Number.isSafeInteger(Number(input.acceptedOrderRow))&&Number(input.acceptedOrderRow)>0?Number(input.acceptedOrderRow):null
 };
}
export function saveQuoteDraftList(drafts,input,now=new Date().toISOString()){
 const rows=Array.isArray(drafts)?drafts:[];
 const old=rows.find(x=>x.id===input.id);
 if(old?.status==='Aceptada')throw Error('Una cotización aceptada no puede editarse.');
 if(input.status==='Aceptada')throw Error('Para aceptar una cotización, crea primero el pedido.');
 const entry=quoteDraftValidate({...old,...input,createdAt:old?.createdAt||now},{id:old?.id||'',now});
 return {entry,items:[entry,...rows.filter(x=>x.id!==entry.id)].slice(0,500)};
}
export function setQuoteDraftStatus(drafts,id,status,{orderRow=null,now=new Date().toISOString()}={}){
 const row=(drafts||[]).find(x=>x.id===id);
 if(!row)throw Error('No encontramos esa cotización.');
 if(!QUOTE_STATUSES.includes(status))throw Error('Estado de cotización inválido.');
 if(row.status==='Aceptada'&&status!=='Aceptada')throw Error('La cotización ya está vinculada a un pedido.');
 if(status==='Aceptada'&&(!Number.isSafeInteger(Number(orderRow))||Number(orderRow)<=0))
  throw Error('Primero debe guardarse el pedido para aceptar la cotización.');
 return (drafts||[]).map(x=>x.id===id?{...x,status,updatedAt:now,...(status==='Aceptada'?{acceptedOrderRow:Number(orderRow)}:{})}:x);
}
export function removeQuoteDraft(drafts,id){
 const row=(drafts||[]).find(x=>x.id===id);
 if(!row)throw Error('Cotización no encontrada.');
 if(row.status==='Aceptada')throw Error('No puedes eliminar una cotización aceptada y vinculada a un pedido.');
 return drafts.filter(x=>x.id!==id);
}
export function readLocalQuotes(storage,key='impresionart3d_quote_drafts_v1'){
 try{const data=JSON.parse(storage.getItem(key)||'[]');return Array.isArray(data)?data.filter(x=>x&&typeof x.id==='string').slice(0,500):[]}
 catch{return []}
}
export function writeLocalQuotes(storage,items,key='impresionart3d_quote_drafts_v1'){
 storage.setItem(key,JSON.stringify(items.slice(0,500)));return items;
}
