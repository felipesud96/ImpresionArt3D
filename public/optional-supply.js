// Opciones de venta que consumen materiales no impresos: fotografías, tarjetas, etc.
// Inventario compartido con Empaques, pero cada artículo tiene kind='insumo'.
const reject=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const decimal=n=>Math.round((Number(n)||0)*10000)/10000;
const cash=n=>Math.round((Number(n)||0)*100)/100;

export function optionalSupplyFor(product,products=[]){
 if(!product)return null;
 const base=product.isVariant?products.find(p=>p.code===product.baseCode&&!p.isVariant):product;
 return base?.optionalSupply||product.optionalSupply||null;
}

export function validateOptionalSupply(input,resources=[]){
 if(!input||!input.code)return null;
 const code=String(input.code);
 const supply=resources.find(i=>i.code===code&&i.active!==false&&i.kind==='insumo');
 if(!supply)reject('El insumo adicional debe existir y estar activo en Empaques e insumos.');
 const quantity=Number(input.unitsPerSelection);
 const surcharge=Number(input.pricePerSelection??0);
 if(!Number.isFinite(quantity)||quantity<=0||quantity>100||Math.abs(Math.round(quantity*10000)-quantity*10000)>0.000001)
  reject('El consumo por fotografía debe ser mayor que cero y tener como máximo cuatro decimales.');
 if(!Number.isFinite(surcharge)||surcharge<0||surcharge>100000000)
  reject('El precio adicional no puede ser negativo.');
 const label=String(input.label||'Fotografía impresa').trim();
 if(!label||label.length>90)reject('El nombre de la opción adicional es inválido.');
 return {code,unitsPerSelection:decimal(quantity),pricePerSelection:cash(surcharge),label};
}

export function calculateOptionalSupply(config,numberOfSelections,quantity,resources=[]){
 const selected=Number(numberOfSelections??0),count=Number(quantity);
 if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(selected)||selected<0||selected>count)
  reject('La cantidad con fotografía debe estar entre 0 y la cantidad de productos.');
 if(!selected)return {selected:0,price:0,consumed:0,code:null,label:''};
 if(!config?.code)reject('El producto no tiene fotografía adicional habilitada.');
 const item=resources.find(x=>x.code===config.code&&x.kind==='insumo'&&x.active!==false);
 if(!item)reject('No se encontró el insumo adicional habilitado.',409);
 return {selected,price:cash(selected*config.pricePerSelection),consumed:decimal(selected*config.unitsPerSelection),
  code:item.code,label:config.label,unitCost:cash(Number(item.unitCost||0)*config.unitsPerSelection)};
}
