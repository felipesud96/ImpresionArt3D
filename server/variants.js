// Variantes: cada receta se crea como un SKU propio en Catálogo.
// Así los pedidos siguen usando exactamente las fórmulas de costo, stock y diezmo de Google Sheets.
import {sheets} from './google.js';

export const VARIANT_SHEET='PiVe Variantes';
const Q="'PiVe Variantes'";
const LIMIT=1000;
function normalize(row,i){
 const [baseCode,code,label,mode,status,updatedAt]=row;
 if(!baseCode||!code)return null;
 return {row:i+2,baseCode:String(baseCode),code:String(code),label:String(label||'Variante'),
   mode:mode==='FIJA'?'FIJA':'LIBRE',active:status!=='Inactiva',updatedAt:String(updatedAt||'')};
}
export async function readVariantRecords(){
 try{
  const x=await sheets('/values/'+encodeURIComponent(Q+'!A1:F'+LIMIT)+'?valueRenderOption=UNFORMATTED_VALUE');
  const rows=x.values||[];
  return {enabled:rows[0]?.[0]==='Producto base',entries:rows.slice(1).map(normalize).filter(Boolean)};
 }catch(e){
  if(e.status===400&&/Unable to parse range|does not exist|not found|unknown/i.test(e.message))
   return {enabled:false,entries:[]};
  throw e;
 }
}
export function withVariants(state,source){
 const raw=source?.entries||[];
 const originals=state.products||[];
 const productByCode=new Map(originals.map(x=>[x.code.toUpperCase(),x]));
 const bySku=new Map(raw.filter(r=>productByCode.has(r.code.toUpperCase())&&productByCode.has(r.baseCode.toUpperCase()))
   .map(r=>[r.code.toUpperCase(),r]));
 const products=originals.map(p=>{
  const meta=bySku.get(p.code.toUpperCase());
  const baseCode=meta?.baseCode||p.code;
  const base=productByCode.get(baseCode.toUpperCase());
  return {...p,baseCode,variantLabel:meta?.label||'Principal · colores a elección',
   variantMode:meta?.mode||'LIBRE',active:meta?.active??true,
   isVariant:!!meta&&baseCode.toUpperCase()!==p.code.toUpperCase(),
   imageUrl:p.imageUrl||base?.imageUrl||''};
 });
 const variants=products.map(p=>({code:p.code,baseCode:p.baseCode,label:p.variantLabel,mode:p.variantMode,active:p.active,
  isVariant:p.isVariant,grams:p.grams,colors:p.colors,price:p.price,productName:p.name}));
 const sales=(state.sales||[]).map(s=>({...s,variantLabel:bySku.get(s.code.toUpperCase())?.label||''}));
 return {...state,products,sales,variants,features:{...(state.features||{}),variants:!!source?.enabled}};
}
async function ensureSheet(){
 const existing=await readVariantRecords();
 if(existing.enabled)return;
 const m=await sheets('?fields=sheets.properties(sheetId,title)');
 if((m.sheets||[]).some(x=>x.properties?.title===VARIANT_SHEET))
  throw Object.assign(new Error('Ya existe una pestaña PiVe Variantes con otro formato; no se modificará.'),{status:409});
 await sheets(':batchUpdate',{method:'POST',
  body:JSON.stringify({requests:[{addSheet:{properties:{title:VARIANT_SHEET,hidden:true,gridProperties:{rowCount:LIMIT,columnCount:6}}}}]})});
 await sheets('/values/'+encodeURIComponent(Q+'!A1:F1')+'?valueInputOption=RAW',{method:'PUT',
  body:JSON.stringify({values:[['Producto base','Código variante','Nombre variante','Tipo','Estado','Actualizado']]})});
}
export async function saveVariantRecord(variant){
 await ensureSheet();
 const current=await readVariantRecords();
 if(!current.enabled)throw Object.assign(new Error('No se pudo iniciar PiVe Variantes.'),{status:503});
 const old=current.entries.find(x=>x.code.toUpperCase()===variant.code.toUpperCase());
 let row=old?.row;
 if(!row){const busy=new Set(current.entries.map(x=>x.row));for(let i=2;i<=LIMIT;i++){if(!busy.has(i)){row=i;break;}}}
 if(!row)throw Object.assign(new Error('La tabla de variantes está llena.'),{status:409});
 const values=[[variant.baseCode,variant.code,variant.label,variant.mode,variant.active===false?'Inactiva':'Activa',new Date().toISOString()]];
 await sheets('/values/'+encodeURIComponent(Q+'!A'+row+':F'+row)+'?valueInputOption=RAW',
  {method:'PUT',body:JSON.stringify({values})});
 return {row};
}
