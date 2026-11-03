import {createHash} from 'node:crypto';

function config(){
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME||'';
  const apiKey=process.env.CLOUDINARY_API_KEY||'';
  const apiSecret=process.env.CLOUDINARY_API_SECRET||'';
  if(!cloudName || !apiKey || !apiSecret){
    throw Object.assign(new Error('Faltan variables de Cloudinary. Configura CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.'),{status:503});
  }
  return {cloudName, apiKey, apiSecret, folder:process.env.CLOUDINARY_FOLDER||'impresionart3d/productos'};
}

function signature(params, apiSecret){
  const toSign=Object.entries(params)
    .filter(([,v])=>v!==undefined && v!==null && v!=='')
    .sort(([a],[b])=>a.localeCompare(b))
    .map(([k,v])=>`${k}=${v}`)
    .join('&');
  return createHash('sha1').update(toSign+apiSecret).digest('hex');
}

export async function uploadProductImage({dataUrl, productCode}){
  if(typeof dataUrl!=='string' || !dataUrl.startsWith('data:image/')){
    throw Object.assign(new Error('Selecciona una imagen válida.'),{status:400});
  }
  if(dataUrl.length > 10_000_000){
    throw Object.assign(new Error('La imagen es demasiado grande. Usa una foto más liviana.'),{status:413});
  }
  const {cloudName, apiKey, apiSecret, folder}=config();
  const timestamp=Math.floor(Date.now()/1000);
  const public_id=`${String(productCode||'producto').trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'-')}-${Date.now()}`;
  const params={folder, public_id, overwrite:'false', timestamp};
  const form=new URLSearchParams({
    file:dataUrl,
    api_key:apiKey,
    timestamp:String(timestamp),
    folder,
    public_id,
    overwrite:'false',
    signature:signature(params, apiSecret)
  });
  const url=`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const reply=await fetch(url,{method:'POST',body:form,signal:AbortSignal.timeout(30000)});
  const result=await reply.json().catch(()=>({}));
  if(!reply.ok || !result.secure_url){
    throw Object.assign(new Error(result.error?.message||'No se pudo subir la imagen a Cloudinary.'),{status:502});
  }
  return {
    imageUrl: result.secure_url,
    imagePublicId: result.public_id,
    width: result.width,
    height: result.height,
    bytes: result.bytes,
    format: result.format
  };
}
