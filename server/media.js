import {sheets} from './google.js';

export const MEDIA_SHEET='PiVe Media';
const quoted=`'${MEDIA_SHEET}'`;
const MAX_ROWS=1000;

function normalize(row, rowNumber){
  const [code, imageUrl, publicId, updatedAt]=row;
  if(!code) return null;
  return { row: rowNumber, code: String(code), imageUrl: String(imageUrl||''), imagePublicId: String(publicId||''), updatedAt: String(updatedAt||'') };
}

export async function readProductMedia(){
  try{
    const x=await sheets(`/values/${encodeURIComponent(`${quoted}!A1:D${MAX_ROWS}`)}?valueRenderOption=UNFORMATTED_VALUE`);
    const rows=x.values||[];
    return {
      enabled: rows[0]?.[0]==='Código',
      entries: rows.slice(1).map((row,i)=>normalize(row,i+2)).filter(Boolean)
    };
  }catch(e){
    if(e.status===400 && /Unable to parse range|does not exist|not found|unknown/i.test(e.message)) return {enabled:false,entries:[]};
    throw e;
  }
}

export async function ensureMediaSheet(){
  const meta=await sheets('?fields=sheets.properties(sheetId,title,hidden)');
  const found=(meta.sheets||[]).find(s=>s.properties?.title===MEDIA_SHEET);
  const current=await readProductMedia();
  if(current.enabled) return {enabled:true, alreadyEnabled:true};
  if(found) throw Object.assign(new Error('Existe una pestaña PiVe Media con un formato distinto; no se modificará automáticamente.'),{status:409});
  await sheets(':batchUpdate',{
    method:'POST',
    body:JSON.stringify({requests:[{addSheet:{properties:{title:MEDIA_SHEET,hidden:true,gridProperties:{rowCount:MAX_ROWS,columnCount:4}}}}]})
  });
  await sheets(`/values/${encodeURIComponent(`${quoted}!A1:D2`)}?valueInputOption=RAW`,{
    method:'PUT',
    body:JSON.stringify({values:[['Código','Imagen URL','Cloudinary Public ID','Actualizado'],['','','','']]})
  });
  await sheets(':batchUpdate',{
    method:'POST',
    body:JSON.stringify({requests:[{repeatCell:{range:{sheetId:(await sheets('?fields=sheets.properties(sheetId,title)')).sheets.find(s=>s.properties?.title===MEDIA_SHEET).properties.sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:4},cell:{userEnteredFormat:{textFormat:{bold:true}}},fields:'userEnteredFormat.textFormat.bold'}}]})
  }).catch(()=>{});
  return {enabled:true, alreadyEnabled:false};
}

export async function upsertProductMedia(code,{imageUrl='',imagePublicId=''}={}){
  if(!code) throw Object.assign(new Error('Falta el código del producto para asociar la imagen.'),{status:400});
  await ensureMediaSheet();
  const media=await readProductMedia();
  const codeKey=String(code).trim().toUpperCase();
  const existing=media.entries.find(x=>String(x.code).trim().toUpperCase()===codeKey);
  if(!existing && !imageUrl && !imagePublicId) return {row:null, code:codeKey, imageUrl:'', imagePublicId:'', updatedAt:''};
  const row=existing?.row || (()=>{
    const used=new Set(media.entries.map(x=>x.row));
    for(let i=2;i<=MAX_ROWS;i++) if(!used.has(i)) return i;
    throw Object.assign(new Error('La pestaña PiVe Media llegó a su límite.'),{status:409});
  })();
  const now=new Date().toISOString();
  await sheets(`/values/${encodeURIComponent(`${quoted}!A${row}:D${row}`)}?valueInputOption=RAW`,{
    method:'PUT',
    body:JSON.stringify({values:[[codeKey, imageUrl||'', imagePublicId||'', now]]})
  });
  return {row, code:codeKey, imageUrl:imageUrl||'', imagePublicId:imagePublicId||'', updatedAt:now};
}

export function mergeProductMedia(products, mediaSource){
  const map=new Map((mediaSource?.entries||[]).map(item=>[String(item.code).trim().toUpperCase(), item]));
  return products.map(p=>{
    const media=map.get(String(p.code).trim().toUpperCase());
    return media ? {...p, imageUrl: media.imageUrl, imagePublicId: media.imagePublicId, imageUpdatedAt: media.updatedAt} : {...p, imageUrl:'', imagePublicId:'', imageUpdatedAt:''};
  });
}
