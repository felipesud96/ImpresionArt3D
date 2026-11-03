import {createSign} from 'node:crypto';

const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
let token='', expiry=0;
function config(){
  const raw=process.env.GOOGLE_SERVICE_ACCOUNT_JSON || (process.env.GOOGLE_SERVICE_ACCOUNT_B64?Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_B64,'base64').toString('utf8'):'');
  if(!raw)throw Object.assign(new Error('Faltan las credenciales privadas de Google.'),{status:503});
  let data;try{data=JSON.parse(raw)}catch{throw Object.assign(new Error('GOOGLE_SERVICE_ACCOUNT_JSON debe ser un JSON válido.'),{status:503})}
  if(!data.client_email || !data.private_key)throw Object.assign(new Error('Cuenta de servicio incompleta.'),{status:503});
  return data;
}
async function accessToken(){
  if(token && Date.now()<expiry-120000)return token;
  const s=config(), now=Math.floor(Date.now()/1000),uri=s.token_uri||'https://oauth2.googleapis.com/token';
  const header={alg:'RS256',typ:'JWT'},body={iss:s.client_email,scope:'https://www.googleapis.com/auth/spreadsheets',aud:uri,iat:now,exp:now+3500};
  const msg=`${encode(header)}.${encode(body)}`;const sign=createSign('RSA-SHA256');sign.update(msg);sign.end();
  const assertion=`${msg}.${sign.sign(s.private_key).toString('base64url')}`;
  const reply=await fetch(uri,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(15000)});
  const result=await reply.json();if(!reply.ok)throw Object.assign(new Error('No se pudo autenticar con Google Sheets. Revisa la cuenta de servicio.'),{status:502});
  token=result.access_token;expiry=Date.now()+(result.expires_in||3600)*1000;return token;
}
export async function sheets(path,options={}){
  const sid=process.env.GOOGLE_SHEET_ID;
  if(!sid)throw Object.assign(new Error('Falta GOOGLE_SHEET_ID.'),{status:503});
  const auth=await accessToken();const url=`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sid)}${path}`;
  const reply=await fetch(url,{...options,headers:{Authorization:`Bearer ${auth}`,'Content-Type':'application/json',...(options.headers||{})},signal:AbortSignal.timeout(25000)});
  const result=await reply.json().catch(()=>({}));
  if(!reply.ok){const code=reply.status===403?'La cuenta de servicio no tiene permisos de edición en la planilla.':result.error?.message||'Error al consultar Google Sheets.';
    throw Object.assign(new Error(code),{status:reply.status>=500?502:reply.status});}
  return result;
}
export async function readRanges(ranges){
  const q=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'FORMATTED_STRING'});
  for(const r of ranges)q.append('ranges',r);
  const x=await sheets(`/values:batchGet?${q}`);
  return x.valueRanges||[];
}
export async function writeCells(data){
  return sheets('/values:batchUpdate',{method:'POST',body:JSON.stringify({valueInputOption:'USER_ENTERED',data})});
}
