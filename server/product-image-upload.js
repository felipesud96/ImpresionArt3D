// Decide cómo subir una foto antes de contactar Cloudinary.
// El formulario nuevo todavía NO tiene un producto persistido en PostgreSQL.
import {validateProductCode} from './product-code.js';

const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};

export function planProductImageUpload(products,input={}){
 const code=String(input.productCode||'').trim();
 if(!code)fail('Primero ingresa el código del producto.');
 if(!Array.isArray(products))fail('No se pudo consultar el catálogo.',503);
 if(input.attachToProduct===true){
  const existing=products.find(p=>p.code===code&&!p.archivedAt&&!p.isVariant);
  if(!existing)fail('Producto no encontrado. Actualiza el Catálogo y vuelve a editarlo.',404);
  return {code:existing.code,attachToProduct:true};
 }
 // Un código de un producto nuevo debe ser válido y no duplicado.
 // validateProductCode normaliza el SKU nuevo a mayúsculas,
 // pero jamás modifica el código histórico al editar.
 const newCode=validateProductCode(code,products);
 return {code:newCode,attachToProduct:false};
}
