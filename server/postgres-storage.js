// Persistencia segura en Supabase/PostgreSQL mediante PostgREST (sin dependencia NPM).
// El servidor usa una clave secreta de Supabase; nunca enviarla al navegador ni registrarla.
import {createHash} from 'node:crypto';
const API=()=>String(process.env.SUPABASE_URL||'').replace(/\/$/,'');
const KEY=()=>String(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
const fail=(message,status=503)=>{throw Object.assign(new Error(message),{status})};
export function explainSupabaseAuthError(status,body=''){
 // Nunca mostrar respuestas completas ni valores de apikey en mensajes o registros.
 const raw=String(body).toLowerCase().slice(0,4000);
 let obj={};try{obj=JSON.parse(body)}catch{}
 const code=String(obj?.code||'').toLowerCase();
 const reason=[code,obj?.message,obj?.error,obj?.msg].filter(x=>typeof x==='string').join(' ').toLowerCase();
 const combined=reason+' '+raw;
 if(/invalid api.?key|invalid apikey|api.?key invalid|invalid_key/.test(combined))
  return 'Supabase '+status+': clave API no válida para el proyecto. Comprueba que SUPABASE_SECRET_KEY esté completa y pertenezca al mismo proyecto de SUPABASE_URL.';
 if(/invalid jwt|jwt expired|jwt malformed|jwt decode|pgrst301|jwt signature/.test(combined))
  return 'Supabase '+status+': se recibió un JWT inválido. Comprueba el tipo de clave y que Render tenga la versión actual.';
 if(/permission denied|insufficient_privilege|row.level security|42501/.test(combined))
  return 'Supabase '+status+': la clave autenticó, pero no tiene autorización para escribir en pive_state. Revisa la clave de servidor y los permisos de la tabla.';
 if(/missing authorization|no authorization header|authorization header missing|no api key|missing api key/.test(combined))
  return 'Supabase '+status+': no recibió una clave API válida. Comprueba la variable SUPABASE_SECRET_KEY y el despliegue en Render.';
 return 'Supabase '+status+': solicitud rechazada. Revisa las claves de servidor y el proyecto configurado en Render (sin publicar sus valores).';
}
function configured(){
 if(!/^https:\/\/[a-z0-9.-]+$/i.test(API())||!KEY())fail('Configura SUPABASE_URL y SUPABASE_SECRET_KEY en Render.');
 if(KEY().startsWith('sb_publishable_'))fail('SUPABASE_SECRET_KEY contiene una clave pública. Debes configurar una clave secret (sb_secret_...) del proyecto.');
}
async function req(method,query,{body,prefer}={}){
 configured();
 const response=await fetch(API()+'/rest/v1/pive_state'+query,{
  method,headers:{apikey:KEY(),...(KEY().startsWith('eyJ')?{Authorization:'Bearer '+KEY()}:{}),'Content-Type':'application/json',
   ...(prefer?{Prefer:prefer}:{})},body:body===undefined?undefined:JSON.stringify(body)
 });
 if(!response.ok){
  const details=await response.text().catch(()=>String(response.status));
  if(response.status===404||response.status===406||response.status===42)fail('Tabla pive_state no disponible: ejecuta db/002-postgres-state.sql.',503);
  if(response.status===401||response.status===403)fail(explainSupabaseAuthError(response.status,details),503);
  if(response.status===409)return null;
  fail('Error de base de datos ('+response.status+'): '+details.slice(0,160),503);
 }
 const raw=await response.text();
 return raw?JSON.parse(raw):[];
}
export const snapshotFingerprint=state=>createHash('sha256').update(JSON.stringify(state)).digest('hex');
export async function readDatabase(){
 const rows=await req('GET','?id=eq.1&select=id,revision,payload&limit=1');
 if(!rows.length)fail('La base de datos está vacía. Importa primero los datos desde Google Sheets.',409);
 return {revision:Number(rows[0].revision),payload:rows[0].payload};
}
export async function saveInitialSnapshot(payload){
 if(!payload||typeof payload!=='object'||!payload.state?.products||!payload.state?.sales)
  fail('El archivo de migración no contiene productos o pedidos.',400);
 const fingerprint=snapshotFingerprint(payload.state);
 const data={id:1,revision:1,payload:{...payload,migration:{...(payload.migration||{}),fingerprint,at:new Date().toISOString()}}};
 const response=await req('POST','?on_conflict=id',{body:data,prefer:'return=representation,resolution=ignore-duplicates'});
 if(response?.length===1)return {created:true,fingerprint,revision:1};
 fail('La base de datos ya contiene información. No se reemplaza una migración existente.',409);
}
export async function changeDatabase(mutator){
 // CAS evita sobrescribir cambios simultáneos; una actualización escribe TODO el estado.
 for(let retry=0;retry<6;retry++){
  const entry=await readDatabase();
  const next=structuredClone(entry.payload);
  const result=await mutator(next);
  if(result?.abort)return result;
  const rows=await req('PATCH','?id=eq.1&revision=eq.'+entry.revision,{
    body:{revision:entry.revision+1,payload:next,changed_at:new Date().toISOString()},
    prefer:'return=representation'
  });
  if(rows?.length===1)return {revision:entry.revision+1,result:result||{ok:true}};
 }
 fail('Se modificaron datos simultáneamente. Intenta guardar de nuevo.',409);
}
export async function databaseIsConfigured(){return Boolean(API()&&KEY())}
