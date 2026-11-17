// Única política de costeo estimado para Catálogo, Cotizador y Pedidos.
// No altera costos congelados de ventas anteriores ni registra movimientos de stock.
// Valores de dinero se redondean a dos decimales: CLP puede tener costos fraccionarios.
export const roundCost=value=>Math.round((Number(value)+Number.EPSILON)*100)/100;
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const positive=value=>Number.isFinite(Number(value))&&Number(value)>0;
const lookup=(records,key,field)=>records.find(x=>x?.[field]===key);

/**
 * Receta por UNA unidad; el empaque y los insumos son componentes diferentes.
 * Si falta un costo, no se lo inventa: se señala con complete=false y missing.
 */
export function recipeCost(product={},inventory=[],materials=[],energy={}){
 const missing=[];
 let filament=0;
 const colors=(product.colors||[]).filter(x=>positive(x?.grams));
 if(!colors.length)missing.push('gramos de filamento');
 for(const part of colors){
  const material=lookup(inventory,part.color,'color');
  if(!positive(material?.costPerGram))missing.push('precio del filamento '+String(part.color||''));
  else filament+=finite(part.grams)*finite(material.costPerGram);
 }
 let packaging=0;
 let fixed=0;
 const packageLines=product.defaultPackaging?.code
  ?[{code:product.defaultPackaging.code,quantityPerUnit:product.defaultPackaging.quantityPerUnit}]:[];
 const materialLines=[...packageLines,...(product.fixedSupplies||[])];
 const used=new Set();
 for(const line of materialLines){
  if(!line?.code)continue;
  const item=lookup(materials,line.code,'code');
  const qty=finite(line.quantityPerUnit);
  if(used.has(line.code)){missing.push('material duplicado '+line.code);continue;}
  used.add(line.code);
  if(!item||!positive(item.unitCost)||!(qty>0)){
   missing.push('costo o cantidad del material '+(item?.name||line.code));
   continue;
  }
  const amount=qty*finite(item.unitCost);
  if(packageLines.some(x=>x.code===line.code))packaging+=amount;
  else fixed+=amount;
 }
 const watts=finite(energy.averageWatts),rate=finite(energy.clpPerKwh),hours=finite(product.hours);
 if(hours<=0)missing.push('horas de impresión');
 if(watts<=0)missing.push('potencia eléctrica');
 if(rate<=0)missing.push('tarifa eléctrica');
 const electricity=watts>0&&rate>0&&hours>0?watts/1000*hours*rate:0;
 const breakdown={
  filament:roundCost(filament),electricity:roundCost(electricity),
  packaging:roundCost(packaging),fixedSupplies:roundCost(fixed)
 };
 const packagingAndSupplies=roundCost(breakdown.packaging+breakdown.fixedSupplies);
 return {
  ...breakdown,packagingAndSupplies,
  unitCost:roundCost(breakdown.filament+breakdown.electricity+packagingAndSupplies),
  complete:missing.length===0,missing:[...new Set(missing)]
 };
}

/** Precio de fabricación de los colores elegidos, preservando el resto de los costos de la receta. */
export function orderEstimate(product={},parts=[],quantity=1,inventory=[],extraCost=0){
 const count=finite(quantity);
 if(count<=0)return {cost:0,complete:false,missing:['cantidad']};
 const missing=[];
 const base=nonFilamentUnitCost(product);
 if(Boolean(product.costIncomplete)||!Number.isFinite(Number(product.unitCost)))
  missing.push('receta o costos del producto');
 let filament=0;
 for(const part of parts){
  const inv=lookup(inventory,part?.color,'color');
  if(!positive(inv?.costPerGram)||!Number.isFinite(Number(part?.grams))||Number(part.grams)<0)
   missing.push('filamento '+String(part?.color||''));
  else filament+=finite(part.grams)*finite(inv.costPerGram);
 }
 return {cost:roundCost(base*count+filament+finite(extraCost)),
  complete:missing.length===0,missing:[...new Set(missing)]};
}
/** Usado por cotizaciones: ellas agregan el empaque explícito por separado. */
export function costWithoutRecipeMaterials(product={}){
 return roundCost(Math.max(0,finite(product.unitCost)-finite(product.packagingUnitCost)));
}
/** Usado por pedidos: empaque e insumos fijos ya están en unitCost. */
export function nonFilamentUnitCost(product={}){
 return roundCost(Math.max(0,finite(product.unitCost)-finite(product.filamentCost)));
}
