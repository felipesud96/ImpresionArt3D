// Vincula una compra registrada en Compras con el inventario de Empaques.
// Una compra de 1 paquete NO equivale a 1 bolsa: el usuario informa las unidades reales.
// No registra un segundo gasto: reutiliza el importe de la compra de origen.
import {randomUUID} from 'node:crypto';

const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const asNumber=value=>Number(value);
const maxUnits=1_000_000;

export function linkPurchaseToPackaging(state,{purchaseRow,code='',name='',units,kind='empaque'}={}){
 const row=Number(purchaseRow);
 if(!Number.isInteger(row)||row<1)fail('Selecciona una compra válida.');
 const purchase=(state.purchases||[]).find(p=>Number(p.row)===row);
 if(!purchase)fail('La compra no existe.',404);
 if(purchase.category!=='Insumos')fail('Solo se pueden vincular compras de Insumos con el inventario de Empaques.');
 const pack=state.packaging||(state.packaging={enabled:true,items:[],purchases:[],assignments:[]});
 pack.items||=[];pack.purchases||=[];pack.assignments||=[];
 if(purchase.packagingLink||pack.purchases.some(p=>Number(p.sourcePurchaseRow)===row))
  fail('Esta compra ya está vinculada a Empaques. No se puede duplicar el stock ni el costo.',409);
 const count=asNumber(units);
 if(!Number.isSafeInteger(count)||count<1||count>maxUnits)fail('Indica cuántas bolsas o unidades reales contiene la compra (número entero positivo).');
 const total=asNumber(purchase.total);
 if(!Number.isFinite(total)||total<=0)fail('La compra debe tener un importe positivo.');
 let item;
 if(code==='__new__'){
  const itemName=String(name||'').trim();
  if(!itemName||itemName.length>120)fail('Escribe el nombre del nuevo tipo de empaque (máximo 120 caracteres).');
  if(pack.items.some(p=>String(p.name||'').trim().toLowerCase()===itemName.toLowerCase()))
   fail('Ese empaque ya existe. Selecciónalo en lugar de crear otro.',409);
  const occupied=new Set(pack.items.map(p=>p.code));
  let index=1;while(occupied.has('PKG-'+String(index).padStart(3,'0')))index++;
  if(!['empaque','insumo'].includes(kind))fail('Tipo de material inválido.');
  item={code:'PKG-'+String(index).padStart(3,'0'),name:itemName,kind,initial:0,initialUnitCost:0,minimum:0,active:true};
  pack.items.push(item);
 }else{
  item=pack.items.find(p=>p.code===code&&p.active!==false);
  if(!item)fail('Selecciona un tipo de empaque o crea uno nuevo.');
 }
 const receipt={
  id:randomUUID(),sourcePurchaseRow:row,code:item.code,name:item.name,
  date:purchase.date||'',supplier:String(purchase.supplier||''),
  quantity:count,total,unitCost:Math.round((total/count)*10000)/10000,
  received:Boolean(purchase.received),note:'Vinculada con Compras: registro #'+row
 };
 pack.purchases.unshift(receipt);
 purchase.packagingLink={purchaseId:receipt.id,code:item.code,units:count};
 return {sourcePurchaseRow:row,code:item.code,name:item.name,units:count,total,unitCost:receipt.unitCost,received:receipt.received};
}

export function syncLinkedPurchaseReception(state,purchase){
 const link=purchase?.packagingLink;
 if(!link)return;
 const receipt=(state.packaging?.purchases||[]).find(p=>p.id===link.purchaseId&&Number(p.sourcePurchaseRow)===Number(purchase.row));
 if(!receipt)fail('La compra vinculada no tiene su recepción de empaque. No se puede modificar el estado.',409);
 receipt.received=Boolean(purchase.received);
}

export function purchasePackagingLink(state,purchase){
 const link=purchase?.packagingLink;
 if(!link)return null;
 const receipt=(state.packaging?.purchases||[]).find(p=>p.id===link.purchaseId&&Number(p.sourcePurchaseRow)===Number(purchase.row));
 if(!receipt)return null;
 return {code:receipt.code,name:receipt.name,units:receipt.quantity,received:receipt.received,unitCost:receipt.unitCost};
}
