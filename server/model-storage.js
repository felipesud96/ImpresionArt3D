import {randomUUID} from 'node:crypto';
const allowed=new Map([['.3mf','model/3mf'],['.stl','model/stl']]);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const base=()=>String(process.env.SUPABASE_URL||'').replace(/\/$/,'');
const key=()=>String(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
async function ensureBucket(){
 const response=await fetch(base()+'/storage/v1/bucket',{method:'POST',headers:{apikey:key(),Authorization:'Bearer '+key(),'Content-Type':'application/json'},body:JSON.stringify({id:'i3d-models',name:'i3d-models',public:false,file_size_limit:10*1024*1024,allowed_mime_types:['model/3mf','model/stl','application/octet-stream']})});
 if(response.ok||response.status===409)return;
 const detail=await response.text().catch(()=> '');
 if(response.status!==400&&response.status!==409)fail('No se pudo preparar el almacenamiento privado de modelos en Supabase ('+response.status+').',503);
}
export async function store3dModel(input){
 if(!/^https:\/\/[a-z0-9.-]+$/i.test(base())||!key())fail('Para almacenar archivos 3D necesitas PostgreSQL/Supabase configurado en Render.',503);
 const name=String(input.fileName||'').slice(0,160),ext=name.toLowerCase().match(/\.(3mf|stl)$/)?.[0];
 if(!ext||!allowed.has(ext))fail('Solo se admiten archivos 3MF y STL.');
 const match=String(input.dataUrl||'').match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
 if(!match)fail('El archivo recibido no tiene un formato válido.');
 const bytes=Buffer.from(match[2],'base64');
 if(!bytes.length||bytes.length>10*1024*1024)fail('El archivo debe pesar como máximo 12 MB.');
 await ensureBucket();
 const path='templates/'+randomUUID()+ext;
 const response=await fetch(base()+'/storage/v1/object/i3d-models/'+path,{method:'POST',headers:{apikey:key(),Authorization:'Bearer '+key(),'Content-Type':'application/octet-stream','x-upsert':'false'},body:bytes});
 if(!response.ok){const detail=await response.text().catch(()=> '');fail('No se pudo guardar el archivo 3D en almacenamiento privado ('+response.status+'). '+detail.slice(0,180),503)}
 return {path,fileName:name,size:bytes.length,storage:'supabase-private'};
}

// Descarga un modelo guardado en el almacenamiento privado (para volver a generar el 3MF con el texto de cada pedido).
export async function fetchStoredModel(path){
 if(!/^templates\/[0-9a-f-]+\.(3mf|stl)$/i.test(String(path||'')))fail('El producto no tiene un modelo guardado.',409);
 if(!/^https:\/\/[a-z0-9.-]+$/i.test(base())||!key())fail('Falta configurar Supabase para leer el modelo guardado.',503);
 const response=await fetch(base()+'/storage/v1/object/i3d-models/'+path,{headers:{apikey:key(),Authorization:'Bearer '+key()}});
 if(!response.ok)fail('No se pudo leer el modelo guardado ('+response.status+').',503);
 return new Uint8Array(await response.arrayBuffer());
}
