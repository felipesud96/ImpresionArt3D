// Pedidos personalizados que llegan desde el catálogo público (producto con nombre en relieve).
// Estado en data.customOrders = {settings, requests}. El cliente solo envía una solicitud; nada entra a
// producción hasta que el administrador la aprueba (entonces se crea el pedido normal).
import {randomUUID,randomInt} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fitName} from '../public/name-relief.js';
import {serverFont} from './name-fonts.js';
import {allowedFont} from '../public/name-fonts.js';
import {currentQuote,applyDatabaseAction} from './postgres-state.js';
import {commercialState} from '../public/phase3-commercial.js';
import {deliveryOptions,normalizeRush,DEFAULT_RUSH} from '../public/rush-pricing.js';

// Revisión interna del diseño: el cliente nunca ve errores; aquí se decide si el archivo se puede generar solo o hay que hacerlo a mano.
function reviewDesign(cfg,name,fontId){
  try{
    const fit=fitName({font:serverFont(fontId),silhouette:cfg.silhouette},name,cfg.params);
    if(!fit.polygons.length)return {manual:true,problems:fit.problems.length?fit.problems:['No se pudo dibujar el nombre.']};
    return {manual:Boolean(fit.hard),problems:fit.problems};
  }catch(e){return {manual:true,problems:[e.message]}}
}
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const todayChile=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const MAX_PENDING=200,MAX_PENDING_PER_PHONE=4;

export function customState(data){
  const c=data.customOrders&&typeof data.customOrders==='object'?data.customOrders:(data.customOrders={});
  if(!Array.isArray(c.requests))c.requests=[];
  return c;
}
export const customSettings=data=>normalizeRush(customState(data).settings||DEFAULT_RUSH);

// Nombre que escribe el cliente: letras (con tildes), espacios y . ' -
export function cleanCustomerName(raw){
  const value=String(raw??'').normalize('NFC').replace(/\s+/g,' ').trim();
  if(!value)fail('Escribe el nombre que irá en el producto.');
  if(value.length>30)fail('El nombre puede tener hasta 30 caracteres.');
  if(!/^[\p{L}][\p{L}\s.'-]*$/u.test(value))fail('El nombre solo puede tener letras, espacios, punto, guion y apóstrofe.');
  return value;
}
const cleanPhone=raw=>{const d=String(raw??'').replace(/[^\d]/g,'');if(d.length<8||d.length>15)fail('Ingresa un teléfono válido para contactarte.');return d};

function customProduct(data,code){
  const state=data.state||{},published=new Set(commercialState(data).publicCodes);
  const product=(state.products||[]).find(p=>p.code===String(code||'')&&p.active!==false&&!p.archivedAt);
  if(!product)fail('Ese producto ya no está disponible.',404);
  const base=product.isVariant?(state.products||[]).find(p=>p.code===product.baseCode&&!p.isVariant):product;
  if(!base||!published.has(base.code))fail('Ese producto no está publicado.',404);
  const cfg=product.nameRelief?.enabled?product.nameRelief:base.nameRelief?.enabled?base.nameRelief:null;
  if(!cfg)fail('Este producto no admite nombre personalizado.',409);
  return {product,cfg};
}
function chosenColors(product,color){
  const slots=(product.colors||[]).filter(c=>Number(c.grams)>0).map(c=>c.color);
  const allowed=new Set((product.allowedColors||product.colors||[]).map(c=>typeof c==='string'?c:c.color));
  if(!color)return slots;
  if(!allowed.has(color))fail('Ese color no está disponible.');
  return slots.map((c,i)=>i===0?color:c);
}

// Valores que ve el cliente. Nunca devuelve costos ni datos internos.
// Factor real/estimado de las últimas impresiones terminadas (acotado 0,5–2). Con menos de 3 trabajos no se corrige.
export function printCalibration(data){
  const done=customState(data).requests.filter(r=>r.print?.state==='done'&&r.print.actualHours>0&&r.estimatedHours>0).slice(0,10);
  if(done.length<3)return {factor:1,samples:done.length};
  const real=done.reduce((a,r)=>a+r.print.actualHours,0),est=done.reduce((a,r)=>a+r.estimatedHours,0);
  return {factor:Math.min(2,Math.max(0.5,Math.round(real/est*100)/100)),samples:done.length};
}

const MAX_ITEMS=10,MAX_TOTAL=30;
// Lista de nombres del pedido: [{name,color,quantity}]. Sin lista, se usa el formato antiguo (un nombre y una cantidad).
export function normalizeItems(input,{names=true}={}){
  const raw=Array.isArray(input.items)&&input.items.length?input.items:[{name:input.name,color:input.color,quantity:input.quantity}];
  if(raw.length>MAX_ITEMS)fail(`Puedes pedir hasta ${MAX_ITEMS} nombres por solicitud.`);
  const items=raw.map(x=>{
    const quantity=Number(x.quantity);
    if(!Number.isInteger(quantity)||quantity<1||quantity>20)fail('La cantidad de cada nombre debe ser entre 1 y 20.');
    return {name:names?cleanCustomerName(x.name):String(x.name??''),color:String(x.color||''),quantity,font:String(x.font||'').slice(0,30)};
  });
  if(items.reduce((a,x)=>a+x.quantity,0)>MAX_TOTAL)fail(`El pedido puede tener hasta ${MAX_TOTAL} unidades en total.`);
  return items;
}

export function customQuote(data,input){
  const quantity=Array.isArray(input.items)&&input.items.length?normalizeItems(input,{names:false}).reduce((a,x)=>a+x.quantity,0):Number(input.quantity);
  if(!Number.isInteger(quantity)||quantity<1||quantity>MAX_TOTAL)fail('La cantidad debe ser entre 1 y 20.');
  if(!Array.isArray(input.items)&&quantity>20)fail('La cantidad debe ser entre 1 y 20.');
  input={...input,color:Array.isArray(input.items)&&input.items.length?(input.items[0].color||''):input.color};
  const boleta=input.boleta==='Sí'?'Sí':'No';
  const {product}=customProduct(data,input.code);
  const settings=customSettings(data);
  const q=currentQuote(data,{code:product.code,quantity,boleta,colors:chosenColors(product,input.color),hoursPerDay:settings.hoursPerDay});
  const calibration=printCalibration(data);
  const ownHours=Math.round(q.work.orderHours*calibration.factor*100)/100;
  const options=deliveryOptions({today:todayChile(),ownHours,normalDays:q.work.estimatedDays,settings})
    .map(o=>({...o,total:Math.round(q.gross+o.fee)}));
  return {code:product.code,quantity,boleta,unitPrice:Math.round(q.unitPrice),subtotal:Math.round(q.gross),ivaIncluded:Math.round(q.vat),options,estimatedHours:ownHours,calibration};
}

export function createCustomRequest(data,input){
  const c=customState(data);
  const items=normalizeItems(input);
  const customer=String(input.customer??'').replace(/\s+/g,' ').trim();
  if(customer.length<2||customer.length>80)fail('Ingresa tu nombre.');
  const phone=cleanPhone(input.phone);
  const pending=c.requests.filter(r=>r.status==='Por aprobar');
  if(pending.length>=MAX_PENDING)fail('Estamos recibiendo muchas solicitudes. Intenta más tarde o escríbenos por WhatsApp.',429);
  if(new Set(pending.filter(r=>r.phone===phone).map(r=>r.reference)).size>=MAX_PENDING_PER_PHONE)fail('Ya tienes solicitudes en revisión. Te contactaremos pronto.',429);
  const total=items.reduce((a,x)=>a+x.quantity,0);
  const quote=customQuote(data,{...input,items});
  const option=quote.options.find(o=>o.id===String(input.tier||'normal'));
  if(!option)fail('Esa opción de entrega ya no está disponible. Actualiza y elige otra.',409);
  const {product,cfg}=customProduct(data,quote.code);
  const productName=product.name+(product.variantLabel&&product.variantLabel!=='Principal'?' · '+product.variantLabel:'');
  const reference='P-'+String(randomInt(0,1e6)).padStart(6,'0'),groupId=randomUUID(),createdAt=new Date().toISOString();
  // Se reparte el valor del pedido entre sus nombres (el último absorbe el redondeo).
  const split=(amount,qty,done,doneQty)=>doneQty+qty===total?amount-done:Math.round(amount*qty/total);
  let sub=0,fee=0,iva=0,tot=0,qtyDone=0;
  const made=items.map((item,index)=>{
    chosenColors(product,item.color);
    const subtotal=split(quote.subtotal,item.quantity,sub,qtyDone),f=split(option.fee,item.quantity,fee,qtyDone),v=split(quote.ivaIncluded,item.quantity,iva,qtyDone),t=split(option.total,item.quantity,tot,qtyDone);
    sub+=subtotal;fee+=f;iva+=v;tot+=t;qtyDone+=item.quantity;
    return {
      id:randomUUID(),reference,createdAt,status:'Por aprobar',
      code:product.code,productName,quantity:item.quantity,color:item.color,name:item.name,customer,phone,boleta:quote.boleta,
      tier:option.id,tierLabel:option.label,deliveryDate:option.date,fee:f,unitPrice:quote.unitPrice,subtotal,
      ivaIncluded:v,total:t,estimatedHours:Math.round(quote.estimatedHours*item.quantity/total*100)/100,orderRow:null,
      groupId,groupIndex:index,groupCount:items.length,font:allowedFont(cfg.fonts,item.font),review:reviewDesign(cfg,item.name,allowedFont(cfg.fonts,item.font))
    };
  });
  c.requests.unshift(...made);
  return {reference,total:option.total,deliveryDate:option.date,tierLabel:option.label,fee:option.fee,
    subtotal:quote.subtotal,ivaIncluded:quote.ivaIncluded,boleta:quote.boleta,name:items.map(x=>x.name).join(', '),names:items.map(x=>({name:x.name,quantity:x.quantity})),
    productName,quantity:total};
}

// Todos los nombres de una misma solicitud se aprueban o rechazan juntos.
const groupOf=(data,request)=>request.groupId?customState(data).requests.filter(r=>r.groupId===request.groupId).sort((a,b)=>a.groupIndex-b.groupIndex):[request];
export function decideCustomRequest(data,input){
  const request=customState(data).requests.find(r=>r.id===input.id);
  if(!request)fail('Solicitud no encontrada.',404);
  const group=groupOf(data,request);
  if(group.some(r=>r.status!=='Por aprobar'))fail('Esta solicitud ya fue revisada.',409);
  const now=new Date().toISOString();
  if(input.decision==='reject'){
    for(const r of group){r.status='Rechazada';r.decidedAt=now;r.reason=String(input.reason||'').slice(0,200)}
    return {id:request.id,status:request.status};
  }
  if(input.decision!=='approve')fail('Decisión inválida.');
  const products=data.state.products||[];
  const first=group[0],names=group.map(r=>`${r.name}${r.quantity>1?' ×'+r.quantity:''}${r.color?' ('+r.color+')':''}`).join(', ');
  const common={client:first.customer,phone:first.phone,boleta:first.boleta,payment:'Pendiente',status:'Por hacer',delivery:first.deliveryDate};
  const created=group.length===1
    ?applyDatabaseAction(data,'create-order',{...common,code:first.code,quantity:first.quantity,colors:chosenColors(products.find(p=>p.code===first.code)||{},first.color),
      price:first.total/first.quantity,detail:`Nombre: ${first.name} · ${first.tierLabel}${first.fee?` (+$${first.fee})`:''} · Solicitud ${first.reference}`})
    :applyDatabaseAction(data,'create-order',{...common,rushFee:group.reduce((a,r)=>a+r.fee,0),
      items:group.map(r=>{
        const prod=products.find(p=>p.code===r.code)||{},def=prod.personalizationFields?.length?prod.personalizationFields:(products.find(p=>p.code===prod.baseCode&&!p.isVariant)?.personalizationFields||[]);
        return {code:r.code,quantity:r.quantity,price:r.unitPrice,colors:chosenColors(prod,r.color),personalization:def.slice(0,1).map(f=>({label:f.label,value:r.name}))};
      }),
      detail:`Nombres: ${names} · ${first.tierLabel} · Solicitud ${first.reference}`});
  for(const r of group){r.status='Aprobada';r.orderRow=created.row;r.decidedAt=now;
    r.print=r.review?.manual?{state:'manual',message:'Hacer a mano: '+(r.review.problems[0]||'el archivo no se pudo generar solo'),updatedAt:now}:{state:'queued',message:'En cola para laminar',updatedAt:now}}
  return {id:request.id,status:'Aprobada',orderRow:created.row,names:group.length};
}

export function saveCustomSettings(data,input){
  const settings=normalizeRush(input);
  customState(data).settings=settings;
  return settings;
}
export const listCustom=data=>({settings:customSettings(data),requests:customState(data).requests.slice(0,200)});

// ---------------------------------------------------------------- cola de impresión (agente del taller)
// print.state: queued → slicing → ready → start-requested → printing → done   (o failed en cualquier punto)
const PRINT_NEXT={slicing:['queued','failed'],ready:['slicing'],'start-requested':['ready'],printing:['start-requested','ready'],done:['printing'],failed:['queued','slicing','ready','start-requested','printing']};
const touch=(r,state,message)=>{r.print={...(r.print||{}),state,message:String(message||'').slice(0,200),updatedAt:new Date().toISOString()}};

// El agente pide el siguiente trabajo aprobado que aún no se ha laminado.
export function claimNextPrintJob(data){
  const r=customState(data).requests.filter(x=>x.status==='Aprobada'&&x.print?.state==='queued').sort((a,b)=>String(a.decidedAt).localeCompare(String(b.decidedAt)))[0];
  if(!r)return {job:null};
  touch(r,'slicing','Laminando en el taller');
  return {job:{id:r.id,reference:r.reference,name:r.name,productName:r.productName,quantity:r.quantity,color:r.color,code:r.code}};
}
// Órdenes pendientes para el agente (iniciar impresión confirmada por el administrador).
export function printCommands(data){
  return {start:customState(data).requests.filter(x=>x.print?.state==='start-requested').map(x=>({id:x.id,gcode:x.print.gcode}))};
}
export function reportPrint(data,input){
  const r=customState(data).requests.find(x=>x.id===input.id);if(!r)fail('Solicitud no encontrada.',404);
  const state=String(input.state||'');
  if(!PRINT_NEXT[state])fail('Estado de impresión inválido.');
  if(!PRINT_NEXT[state].includes(r.print?.state))fail('Transición de impresión no permitida.',409);
  touch(r,state,input.message);
  const now=r.print.updatedAt;
  if(state==='printing')r.print.startedAt=now;
  if(state==='done'||state==='failed'){
    r.print.finishedAt=now;
    if(r.print.startedAt){const h=(Date.parse(now)-Date.parse(r.print.startedAt))/36e5;if(h>0&&h<500)r.print.actualHours=Math.round(h*100)/100}
  }
  if(state==='ready'){const g=String(input.gcode||'');if(!/^[\w .()\-]{1,120}\.gcode$/i.test(g))fail('Nombre de G-code inválido.');r.print.gcode=g}
  if(state==='done'){
    const sale=data.state.sales.find(o=>o.row===r.orderRow);
    const allDone=customState(data).requests.filter(x=>x.orderRow===r.orderRow&&x.status==='Aprobada').every(x=>x.print?.state==='done');
    if(sale&&allDone&&['Por hacer','Imprimiendo'].includes(sale.status))sale.status='Impreso';
  }
  if(state==='printing'){const sale=data.state.sales.find(o=>o.row===r.orderRow);if(sale?.status==='Por hacer')sale.status='Imprimiendo'}
  return {id:r.id,print:r.print};
}
// El administrador confirma que la cama está libre: recién ahí se puede iniciar.
export function requestPrintStart(data,input){
  const r=customState(data).requests.find(x=>x.id===input.id);if(!r)fail('Solicitud no encontrada.',404);
  if(r.print?.state!=='ready')fail('El archivo todavía no está listo para imprimir.',409);
  if(input.bedClear!==true)fail('Confirma que la cama está libre.');
  if(customState(data).requests.some(x=>x.print?.state==='printing'||x.print?.state==='start-requested'))fail('Ya hay una impresión en curso.',409);
  touch(r,'start-requested','Iniciando impresión');return {id:r.id,print:r.print};
}
export function retryPrint(data,input){
  const r=customState(data).requests.find(x=>x.id===input.id);if(!r)fail('Solicitud no encontrada.',404);
  if(r.print?.state!=='failed')fail('Solo se puede reintentar un trabajo con error.',409);
  r.print={state:'queued',message:'Reintento solicitado',updatedAt:new Date().toISOString()};return {id:r.id,print:r.print};
}

// Impresión fallida: el administrador registra los gramos perdidos y se anota como merma del filamento.
export function registerPrintWaste(data,input){
  const r=customState(data).requests.find(x=>x.id===input.id);if(!r)fail('Solicitud no encontrada.',404);
  if(r.print?.state!=='failed')fail('Solo se puede registrar merma de una impresión fallida.',409);
  if(r.print.wasteRow)fail('La merma de este trabajo ya fue registrada.',409);
  const grams=Number(input.grams);if(!(grams>0&&grams<=2000))fail('Ingresa los gramos perdidos (máximo 2000).');
  const color=String(input.color||r.color||'');
  const out=applyDatabaseAction(data,'waste',{color,grams,reason:'Impresión fallida',notes:`Solicitud ${r.reference} · ${r.print.message||''}`.slice(0,200)});
  r.print.wasteRow=out.row;r.print.wasteGrams=grams;
  return {id:r.id,print:r.print,row:out.row};
}

// Esfera hecha a mano (el archivo no se pudo generar solo): el administrador la marca como terminada.
export function markManualDone(data,input){
  const r=customState(data).requests.find(x=>x.id===input.id);if(!r)fail('Solicitud no encontrada.',404);
  if(r.print?.state!=='manual')fail('Este trabajo no está marcado para hacer a mano.',409);
  touch(r,'done','Hecha a mano');
  const sale=data.state.sales.find(o=>o.row===r.orderRow);
  const allDone=customState(data).requests.filter(x=>x.orderRow===r.orderRow&&x.status==='Aprobada').every(x=>x.print?.state==='done');
  if(sale&&allDone&&['Por hacer','Imprimiendo'].includes(sale.status))sale.status='Impreso';
  return {id:r.id,print:r.print};
}
