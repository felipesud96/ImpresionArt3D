// Agrupar productos YA existentes por tamaño sin perder códigos, filas ni historial.
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
export const parseSizeCm=value=>{
 const text=String(value??'').trim();
 if(!text)return null;
 const m=text.match(/(\d+(?:[.,]\d+)?)\s*(cm|mm)\b/i);
 return m?Number(m[1].replace(',','.'))/(m[2].toLowerCase()==='mm'?10:1):null;
};
export const formatSizeCm=value=>{
 const n=Number(value);
 return n.toLocaleString('es-CL',{maximumFractionDigits:2})+' cm';
};
export const validSizeCm=value=>{
 if(value===null||value===undefined||String(value).trim()==='')fail('Indica el tamaño en centímetros.');
 const n=Number(value);
 if(!Number.isFinite(n)||n<=0||n>200||Math.round(n*100)!==n*100)
  fail('El tamaño debe estar entre 0,01 y 200 cm, con hasta dos decimales.');
 return n;
};
const samePalette=(a,b)=>{
 const xs=[...(a.allowedColors||[])].sort(),ys=[...(b.allowedColors||[])].sort();
 return xs.length===ys.length&&xs.every((c,i)=>c===ys[i]);
};
export function groupExistingProductsBySize(state,input={}){
 if(!Array.isArray(state?.products))fail('No se encontró el Catálogo.');
 const base=state.products.find(p=>p.code===input.baseCode&&!p.isVariant);
 const source=state.products.find(p=>p.code===input.sourceCode&&!p.isVariant);
 if(!base||!source||base===source)fail('Selecciona dos productos principales distintos.',404);
 if(base.active===false||source.active===false||base.archivedAt||source.archivedAt)
  fail('No se pueden agrupar productos eliminados o inactivos.',409);
 if(state.products.some(p=>p.isVariant&&p.baseCode===source.code))
  fail('El producto que deseas agregar ya tiene variantes. No se puede anidar un grupo.',409);
 if(state.products.some(p=>p.isVariant&&p.baseCode===base.code&&!p.sizeVariantGroup))
  fail('El producto principal tiene variantes de receta. No se pueden mezclar con tamaños.',409);
 if(base.category!==source.category)fail('Los productos deben pertenecer a la misma categoría.',409);
 if(!samePalette(base,source))
  fail('Los productos tienen paletas de colores distintas. Iguala los colores disponibles antes de agrupar.',409);
 const parentSize=validSizeCm(input.baseSizeCm??base.sizeCm);
 const childSize=validSizeCm(input.sourceSizeCm);
 if(parentSize===childSize)fail('No puedes repetir el mismo tamaño.');
 if(state.products.some(p=>(p.code===base.code||p.baseCode===base.code)&&p.sizeCm===childSize))
  fail('Este tamaño ya existe en el grupo.',409);
 const groupName=String(input.groupName??base.name).trim();
 if(!groupName||groupName.length>100)fail('Escribe el nombre del producto principal (máximo 100 caracteres).');
 // Conservamos códigos, filas, receta, precio, horas, foto y empaques de AMBOS.
 if(!base.sizeVariantGroup){
  base.nameBeforeSizeGrouping=base.name;
  base.name=groupName;
  base.sizeVariantGroup=true;
 }
 base.sizeCm=parentSize;
 base.variantLabel=formatSizeCm(parentSize);
 source.baseCode=base.code;
 source.isVariant=true;
 source.sizeVariantGroup=true;
 source.sizeCm=childSize;
 source.variantLabel=formatSizeCm(childSize);
 // El producto mantiene su estado de color libre/fijo anterior.
 return {baseCode:base.code,sourceCode:source.code,baseSizeCm:parentSize,
  sourceSizeCm:childSize,groupName:base.name,groupMembers:state.products.filter(p=>p.code===base.code||(p.isVariant&&p.baseCode===base.code)).length};
}
export function setGroupedProductSize(state,product,size){
 const sizeCm=validSizeCm(size);
 const root=state.products.find(p=>p.code===(product.isVariant?product.baseCode:product.code)&&!p.isVariant);
 if(!root?.sizeVariantGroup||!product.sizeVariantGroup)fail('Este producto no pertenece a un grupo de tamaños.',409);
 if(state.products.some(p=>p!==product&&(p.code===root.code||p.baseCode===root.code)&&Number(p.sizeCm)===sizeCm))
  fail('Ya existe otro producto con ese tamaño.',409);
 product.sizeCm=sizeCm;
 product.variantLabel=formatSizeCm(sizeCm);
 if(product.isVariant)product.name=root.name+' '+formatSizeCm(sizeCm);
 return sizeCm;
}
