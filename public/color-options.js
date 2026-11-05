// Reglas compartidas de colores configurables entre el catálogo y los pedidos.
export function allowedColorsFor(product,products=[]){
 if(!product)return [];
 const base=product.isVariant?
  products.find(p=>p.code===product.baseCode&&!p.isVariant):null;
 const palette=base?.allowedColors??product.allowedColors;
 return Array.isArray(palette)?[...new Set(palette.filter(x=>typeof x==='string'&&x.trim()))]:[];
}
export function selectableColorsFor(product,products=[],inventory=[]){
 const existing=inventory.map(x=>typeof x==='string'?x:x.color).filter(Boolean);
 const palette=allowedColorsFor(product,products);
 if(product?.variantMode==='FIJA')return (product.colors||[]).filter(x=>Number(x.grams)>0).map(x=>x.color);
 return palette.length?existing.filter(c=>palette.includes(c)):existing;
}
export function validateColorsFor(product,products,selected){
 if(product?.variantMode==='FIJA')return true;
 const palette=allowedColorsFor(product,products);
 if(palette.length&&selected.some(c=>!palette.includes(c)))
  throw Object.assign(new Error('Este producto solo permite: '+palette.join(', ')+'.'),{status:400});
 return true;
}
