// Decide cómo subir una foto antes de contactar Cloudinary.
// Las solicitudes de móviles con una versión antigua no incluyen attachToProduct:
// si el código ya pertenece a un producto, deben tratarlo como una EDICIÓN.
import {validateProductCode} from './product-code.js';

const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};

export function planProductImageUpload(products,input={}){
 const code=String(input.productCode||'').trim();
 if(!code)fail('Primero ingresa el código del producto.');
 if(!Array.isArray(products))fail('No se pudo consultar el catálogo.',503);

 const row=Number(input.productRow);
 const byRow=Number.isSafeInteger(row)&&row>0
  ?products.find(p=>Number(p.row)===row&&!p.isVariant):null;
 if(byRow&&String(byRow.code).toLowerCase()!==code.toLowerCase())
  fail('El código no corresponde al producto que estás editando.',409);

 const matches=products.filter(p=>!p.isVariant&&String(p.code||'').toLowerCase()===code.toLowerCase());
 const existing=byRow||matches.find(p=>p.code===code)||matches[0];
 if(matches.length>1&&!byRow)fail('Hay productos con códigos similares. Abre la ficha y actualiza la app antes de cargar la foto.',409);

 const explicitlyNew=input.attachToProduct===false;
 const explicitlyExisting=input.attachToProduct===true||Boolean(byRow);
 // Un cliente móvil desactualizado no manda attachToProduct. Si existe el código,
 // no debe intentar crear otro SKU y dar «Ese código ya existe».
 const attach=explicitlyExisting||(!explicitlyNew&&Boolean(existing));

 if(attach){
  if(!existing||existing.archivedAt||existing.active===false)
   fail('Producto no encontrado o eliminado. Vuelve al Catálogo y ábrelo nuevamente.',404);
  return {code:existing.code,attachToProduct:true};
 }

 if(explicitlyExisting)fail('Producto no encontrado. Actualiza el Catálogo y vuelve a editarlo.',404);
 const newCode=validateProductCode(code,products);
 return {code:newCode,attachToProduct:false};
}
