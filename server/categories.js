// Clasificación de productos para la vista compacta del catálogo.
// Los datos se guardan fuera de Catálogo y no alteran sus fórmulas.
import {sheets} from './google.js';

const SHEET='PiVe Categorías', RANGE="'PiVe Categorías'", MAX_ROWS=1000;
export const DEFAULT_CATEGORIES=['Navidad','Juguetes','Templos','Iglesia','Decoración','Otros'];
export function normalizeCategory(value){
 const raw=String(value??'').trim().replace(/\s+/g,' ');
 if(!raw||raw.toLowerCase()==='sin categoría')return '';
 if(raw.length>50 || /[\u0000-\u001f\u007f]/.test(raw))
  throw Object.assign(new Error('La categoría debe tener de 1 a 50 caracteres.'),{status:400});
 const known=DEFAULT_CATEGORIES.find(x=>x.toLocaleLowerCase('es-CL')===raw.toLocaleLowerCase('es-CL'));
 return known||raw;
}
export async function readCategories(){
 try{
  const res=await sheets('/values/'+encodeURIComponent(RANGE+'!A1:C'+MAX_ROWS)+'?valueRenderOption=UNFORMATTED_VALUE');
  const rows=res.values||[];
  return {enabled:rows[0]?.[0]==='Código base',
   entries:rows.slice(1).map((r,i)=>({row:i+2,code:String(r[0]||'').trim(),category:String(r[1]||'').trim(),updatedAt:String(r[2]||'')})).filter(x=>x.code)};
 }catch(e){
  if(e.status===400&&/Unable to parse range|does not exist|not found|unknown/i.test(e.message))
   return {enabled:false,entries:[]};
  throw e;
 }
}
export function withCategories(state,source){
 const map=new Map((source?.entries||[]).map(x=>[x.code.toUpperCase(),x.category]));
 const products=(state.products||[]).map(p=>({...p,category:map.get(String(p.baseCode||p.code).toUpperCase())||'Sin categoría'}));
 const names=[...new Set([...DEFAULT_CATEGORIES,...products.map(p=>p.category).filter(x=>x!=='Sin categoría')])];
 return {...state,products,catalogCategories:names,
  features:{...(state.features||{}),categories:Boolean(source?.enabled)}};
}
async function ensureSheet(){
 const current=await readCategories();if(current.enabled)return current;
 const meta=await sheets('?fields=sheets.properties(sheetId,title)');
 if((meta.sheets||[]).some(x=>x.properties?.title===SHEET))
  throw Object.assign(new Error('La pestaña PiVe Categorías existe con un formato distinto. No se modificará.'),{status:409});
 await sheets(':batchUpdate',{method:'POST',
  body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET,hidden:true,gridProperties:{rowCount:MAX_ROWS,columnCount:3}}}}]})});
 await sheets('/values/'+encodeURIComponent(RANGE+'!A1:C1')+'?valueInputOption=RAW',{
  method:'PUT',body:JSON.stringify({values:[['Código base','Categoría','Actualizado']]})});
 return {enabled:true,entries:[]};
}
export async function saveCategory(code,value){
 const baseCode=String(code||'').trim();
 if(!/^[A-Za-z0-9_-]{2,42}$/.test(baseCode))
  throw Object.assign(new Error('Código de producto inválido.'),{status:400});
 const category=normalizeCategory(value);
 let current=await readCategories();
 if(!category&&!current.enabled)return {code:baseCode,category:'Sin categoría',skipped:true};
 if(!current.enabled)current=await ensureSheet();
 const previous=current.entries.find(x=>x.code.toUpperCase()===baseCode.toUpperCase());
 if(previous?.category===category)return {code:baseCode,category:category||'Sin categoría',unchanged:true};
 const occupied=new Set(current.entries.map(x=>x.row));
 let row=previous?.row;
 if(!row)for(let i=2;i<=MAX_ROWS;i++){if(!occupied.has(i)){row=i;break}}
 if(!row)throw Object.assign(new Error('La tabla de categorías está llena.'),{status:409});
 const now=new Date().toISOString();
 await sheets('/values/'+encodeURIComponent(RANGE+'!A'+row+':C'+row)+'?valueInputOption=RAW',{
  method:'PUT',body:JSON.stringify({values:[[baseCode,category,now]]})});
 return {code:baseCode,category:category||'Sin categoría',row};
}
