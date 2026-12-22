// API de operación permanente contra PostgreSQL. No accede a Google Sheets.
import {readDatabase,changeDatabase} from './postgres-storage.js';
import {projectDatabaseState,applyDatabaseAction,currentQuote} from './postgres-state.js';
import {uploadProductImage} from './cloudinary.js';
import {planProductImageUpload} from './product-image-upload.js';

const fail=(message,status=404)=>{throw Object.assign(new Error(message),{status})};
const routeAct=async(action,payload)=>{const x=await changeDatabase(data=>applyDatabaseAction(data,action,payload));return x.result;};

export async function postgresApi(req,res,pathname,{json,body}){
 if(pathname==='/api/state'&&req.method==='GET'){
  const {payload,revision}=await readDatabase();
  return json(res,200,{...projectDatabaseState(payload),storageRevision:revision});
 }
 if(pathname==='/api/cost-simulations'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('save-cost-simulation',await body(req))});
 }
 const costSimulation=pathname.match(/^\/api\/cost-simulations\/([a-zA-Z0-9_-]{1,100})$/);
 if(costSimulation&&req.method==='PATCH'){
  const input=await body(req);
  return json(res,200,{ok:true,record:await routeAct('save-cost-simulation',{
   ...input,id:costSimulation[1]
  })});
 }
 if(costSimulation&&req.method==='DELETE'){
  return json(res,200,{ok:true,record:await routeAct('delete-cost-simulation',{id:costSimulation[1]})});
 }
 if(pathname==='/api/commercial/contacts'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('save-contact',await body(req))});
 }
 if(pathname==='/api/commercial/public-settings'&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('public-catalog-settings',await body(req))});
 }
 const published=pathname.match(/^\/api\/commercial\/publish\/([^/]+)$/);
 if(published&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('publish-product',{...(await body(req)),code:decodeURIComponent(published[1])})});
 }
 if(pathname==='/api/commercial/printers'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('save-printer',await body(req))});
 }
 if(pathname==='/api/production/confirm-plan'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('confirm-production-plan',await body(req))});
 }
 if(pathname==='/api/production/observations'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('record-production-observation',await body(req))});
 }
 if(pathname==='/api/cfo/operations'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('save-cfo-operation',await body(req))});
 }
 const cfoOperation=pathname.match(/^\/api\/cfo\/operations\/([^/]+)$/);
 if(cfoOperation&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('save-cfo-operation',{...(await body(req)),id:decodeURIComponent(cfoOperation[1])})});
 }
 if(cfoOperation&&req.method==='DELETE'){
  return json(res,200,{ok:true,record:await routeAct('delete-cfo-operation',{id:decodeURIComponent(cfoOperation[1])})});
 }
 if(pathname==='/api/quote-drafts'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('save-quote-draft',await body(req))});
 }
 const quoteDraft=pathname.match(/^\/api\/quote-drafts\/([^/]+)$/);
 if(quoteDraft&&req.method==='PATCH'){
  const data=await body(req);return json(res,200,{ok:true,record:await routeAct('save-quote-draft',{...data,id:decodeURIComponent(quoteDraft[1])})});
 }
 if(quoteDraft&&req.method==='DELETE'){
  return json(res,200,{ok:true,record:await routeAct('delete-quote-draft',{id:decodeURIComponent(quoteDraft[1])})});
 }
 const quoteStatus=pathname.match(/^\/api\/quote-drafts\/([^/]+)\/status$/);
 if(quoteStatus&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('quote-status',{...(await body(req)),id:decodeURIComponent(quoteStatus[1])})});
 }
 if(pathname==='/api/quote'&&req.method==='POST'){
  const input=await body(req),{payload}=await readDatabase();
  return json(res,200,currentQuote(payload,input));
 }
 if(pathname==='/api/settings/electricity'&&req.method==='POST'){
  const input=await body(req);
  const output=await routeAct('set-energy',input);
  return json(res,200,{ok:true,record:output});
 }
 if(pathname==='/api/settings/electricity/tariffs'&&req.method==='POST'){
  const input=await body(req);
  const output=await routeAct('add-tariff',input);
  return json(res,200,{ok:true,record:output});
 }
 const filamentColor=pathname.match(/^\/api\/filaments\/([^/]+)\/color$/);
 if(filamentColor&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('set-filament-color',{
   ...(await body(req)),color:decodeURIComponent(filamentColor[1])})});
 }
 const filamentEdit=pathname.match(/^\/api\/filaments\/([^/]+)$/);
 if(filamentEdit&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('patch-filament',{
   ...(await body(req)),color:decodeURIComponent(filamentEdit[1])})});
 }
 if(pathname==='/api/purchases/batch'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('create-purchase-batch',await body(req))});
 }
 if(pathname==='/api/items'&&req.method==='POST'){
  const payload=await body(req);
  const kind={products:'create-product',orders:'create-order',purchases:'create-purchase',waste:'waste'}[payload.kind];
  if(!kind)fail('Sección no válida.',400);
  return json(res,200,{ok:true,record:await routeAct(kind,payload.data||{})});
 }
 if(pathname==='/api/catalog/sizes'&&req.method==='POST'){
  return json(res,200,{ok:true,sizes:await routeAct('sizes-save',await body(req))});
 }
 if(pathname==='/api/catalog/group-sizes'&&req.method==='POST'){
  return json(res,200,{ok:true,group:await routeAct('group-size-batch',await body(req))});
 }
 if(pathname==='/api/orders/groups'&&req.method==='POST'){
  return json(res,200,{ok:true,group:await routeAct('group-orders',await body(req))});
 }
 const orderGroup=pathname.match(/^\/api\/orders\/groups\/(\d+)$/);
 if(orderGroup&&req.method==='DELETE'){
  return json(res,200,{ok:true,group:await routeAct('ungroup-orders',{id:Number(orderGroup[1])})});
 }
 if(pathname==='/api/catalog/group-size'&&req.method==='POST'){
  return json(res,200,{ok:true,group:await routeAct('group-existing-sizes',await body(req))});
 }
 const productArchive=pathname.match(/^\/api\/catalog\/products\/(\d+)\/(archive|restore)$/);
 if(productArchive&&req.method==='POST'){
  const row=Number(productArchive[1]);
  const action=productArchive[2]==='archive'?'archive-product':'restore-product';
  return json(res,200,{ok:true,record:await routeAct(action,{row})});
 }
 const contents=pathname.match(/^\/api\/items\/orders\/(\d+)\/contents$/);
 if(contents&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('edit-order-contents',{
   ...(await body(req)),row:Number(contents[1])})});
 }
 const pricing=pathname.match(/^\/api\/items\/orders\/(\d+)\/pricing$/);
 if(pricing&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('patch-order-pricing',{
   ...(await body(req)),row:Number(pricing[1])})});
 }
 const patch=pathname.match(/^\/api\/items\/(products|orders|purchases)\/(\d+)$/);
 if(patch&&req.method==='PATCH'){
  const kind={products:'patch-product',orders:'patch-order',purchases:'patch-purchase'}[patch[1]];
  return json(res,200,{ok:true,record:await routeAct(kind,{...(await body(req)),row:Number(patch[2])})});
 }
 const category=pathname.match(/^\/api\/categories\/products\/([^/]+)$/);
 if(category&&req.method==='PATCH'){
  const input=await body(req);
  return json(res,200,{ok:true,category:await routeAct('category',{code:decodeURIComponent(category[1]),category:input.category})});
 }
 if(pathname==='/api/variants'&&req.method==='POST'){
  return json(res,200,{ok:true,variant:await routeAct('variant',await body(req))});
 }
 const variant=pathname.match(/^\/api\/variants\/([^/]+)$/);
 if(variant&&req.method==='PATCH'){
  return json(res,200,{ok:true,variant:await routeAct('variant',{...(await body(req)),code:decodeURIComponent(variant[1])})});
 }
 if(pathname==='/api/packaging/link-purchase'&&req.method==='POST'){
  return json(res,200,{ok:true,link:await routeAct('link-package-purchase',await body(req))});
 }
 if(pathname==='/api/packaging/items'&&req.method==='POST'){
  return json(res,200,{ok:true,item:await routeAct('package-item',await body(req))});
 }
 const classification=pathname.match(/^\/api\/packaging\/items\/([^/]+)\/classification$/);
 if(classification&&req.method==='PATCH'){
  return json(res,200,{ok:true,item:await routeAct('package-item-kind',{
   ...(await body(req)),code:decodeURIComponent(classification[1])})});
 }
 if(pathname==='/api/packaging/purchases'&&req.method==='POST'){
  return json(res,200,{ok:true,purchase:await routeAct('package-purchase',await body(req))});
 }
 const receive=pathname.match(/^\/api\/packaging\/purchases\/([^/]+)\/receive$/);
 if(receive&&req.method==='PATCH'){
  return json(res,200,{ok:true,purchase:await routeAct('package-receive',{id:receive[1]})});
 }
 const packageOrder=pathname.match(/^\/api\/packaging\/orders\/(\d+)$/);
 if(packageOrder&&req.method==='PATCH'){
  return json(res,200,{ok:true,assignment:await routeAct('package-order',{...(await body(req)),row:Number(packageOrder[1])})});
 }
 if(pathname==='/api/settings'&&req.method==='PATCH'){
  return json(res,200,{ok:true,record:await routeAct('settings',await body(req))});
 }
 if(pathname==='/api/extras/setup'&&req.method==='POST')
  return json(res,200,{ok:true,enabled:true,alreadyEnabled:true});
 if(pathname==='/api/extras/entry'&&req.method==='POST'){
  return json(res,200,{ok:true,record:await routeAct('extras',await body(req))});
 }
 if(pathname==='/api/upload-image'&&req.method==='POST'){
  const input=await body(req);
  const {payload}=await readDatabase();
  // Validar antes de contactar Cloudinary evita cargas costosas para SKUs incorrectos.
  const plan=planProductImageUpload(payload.state?.products,input);
  const image=await uploadProductImage({dataUrl:input.dataUrl,productCode:plan.code});
  // Para un producto nuevo solo devolvemos la foto: el formulario la asociará
  // cuando el usuario pulse «Guardar producto» y el registro realmente exista.
  if(plan.attachToProduct)await routeAct('upload-image',{code:plan.code,...image});
  return json(res,200,{ok:true,image,attached:plan.attachToProduct});
 }
 fail('Página no encontrada.');
}
