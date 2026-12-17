// Registro de cambios acotado: qué cambió, sobre qué y cuándo. Sin copiar datos de clientes ni montos sensibles.
const MAX_LOG=1000;
const STATUS_ACTIONS={'create-order':['order','Pedido creado'],'patch-order':['order','Pedido actualizado'],'edit-order-contents':['order','Contenido del pedido editado'],
 'patch-order-pricing':['order','Precio del pedido editado'],'group-orders':['order','Pedidos agrupados'],'ungroup-orders':['order','Pedidos separados'],
 'create-purchase':['purchase','Compra registrada'],'patch-purchase':['purchase','Compra actualizada'],'package-purchase':['purchase','Compra de insumo registrada'],
 'package-receive':['purchase','Insumo recibido'],'link-package-purchase':['purchase','Compra vinculada a insumo'],
 'create-product':['product','Producto creado'],'patch-product':['product','Producto editado'],'variant':['product','Variante creada'],
 'archive-product':['product','Producto archivado'],'restore-product':['product','Producto restaurado'],'publish-product':['product','Publicación en catálogo cambiada'],
 'waste':['stock','Merma registrada'],'patch-filament':['stock','Filamento editado'],'set-filament-color':['stock','Color de filamento actualizado'],'package-item':['stock','Insumo creado o editado']};
export function describeChange(action,input={},result={}){
 const meta=STATUS_ACTIONS[action];if(!meta)return null;
 const [entity,label]=meta;
 let ref=input.row??result?.row??input.code??input.color??input.name??'';
 let detail='';
 if(action==='patch-order'){
  const parts=[];if(input.status!==undefined)parts.push('estado → '+input.status);if(input.payment!==undefined)parts.push('pago → '+input.payment);
  if(parts.length)detail=parts.join(', ');
 }else if(action==='patch-purchase'){
  const parts=[];if(input.received!==undefined)parts.push(input.received?'recibida':'no recibida');if(input.paidQuotas!==undefined)parts.push('cuotas pagadas: '+Number(input.paidQuotas));detail=parts.join(', ');
 }else if(action==='waste')detail=`${Number(input.grams)||0} g · ${String(input.reason||'').slice(0,40)}`;
 else if(action==='publish-product')detail=input.published?'publicado':'oculto';
 else if(action==='create-order')detail=`${String(input.code||'').slice(0,30)} × ${Number(input.quantity)||1}`;
 return {entity,ref:String(ref).slice(0,60),label,detail:detail.slice(0,120)};
}
export function recordChange(data,action,input,result){
 const d=describeChange(action,input,result);if(!d)return;
 const log=Array.isArray(data.changeLog)?data.changeLog:(data.changeLog=[]);
 log.unshift({at:new Date().toISOString(),action,...d});
 if(log.length>MAX_LOG)log.length=MAX_LOG;
}
export function changeLogFor(data,{entity,ref,limit=100}={}){
 return (data.changeLog||[]).filter(x=>(!entity||x.entity===entity)&&(ref===undefined||String(x.ref)===String(ref))).slice(0,Math.min(500,limit));
}
