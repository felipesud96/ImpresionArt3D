import {contactKey,customerGrowth,commercialState,saleChannelOptions,printerStatusOptions} from './phase3-commercial.js';
const selectOptions=(choices,selected,esc)=>choices.map(s=>'<option value="'+esc(s)+'" '+(s===selected?'selected':'')+'>'+esc(s)+'</option>').join('');
export function customerGrowthMarkup(state,{esc,clp}){
 if(state.dataBackend!=='postgres')return '';
 const model=customerGrowth(state,state.commercial||{});
 const q=model.quotes;
 const due=model.followUps.slice(0,8);
 const channels=model.channels.filter(x=>x.channel!=='Sin registrar').slice(0,6);
 return '<section class="phase3-panel card panel-pad" aria-label="Panel comercial">'+
  '<div class="section-head"><div><h2>Inteligencia comercial</h2><p class="subtle-note">Cotizaciones, recompra y seguimientos: gestiona las oportunidades desde una sola pantalla.</p></div></div>'+
  '<div class="phase3-stats">'+
  '<div><span>Cotizaciones abiertas</span><strong>'+(q.Borrador+q.Enviada)+'</strong></div>'+
  '<div><span>Aceptadas</span><strong>'+q.Aceptada+'</strong></div>'+
  '<div><span>Conversión de decididas</span><strong>'+(q.conversion===null?'Sin datos':q.conversion+'%')+'</strong></div>'+
  '<div><span>Seguimientos vencidos</span><strong>'+model.followUps.length+'</strong></div></div>'+
  '<p class="subtle-note">La conversión se calcula entre cotizaciones marcadas Aceptadas o Rechazadas; no incluye consultas no registradas.</p>'+
  (due.length?'<div class="phase3-followups"><h3>Contactos para revisar</h3>'+
   due.map(c=>'<div class="phase3-followup"><div><strong>'+esc(c.name)+'</strong><small>Seguimiento: '+esc(c.followUpDate)+' · '+esc(c.channel)+'</small></div>'+
    '<button type="button" class="button small light" data-action="crm-contact" data-query="'+esc(c.name)+'">Ver ficha</button></div>').join('')+
   '</div>':'<p class="phase3-note">No hay seguimientos vencidos. Puedes programarlos desde la ficha de cada cliente.</p>')+
  (channels.length?'<div class="phase3-channel"><h3>Clientes por canal declarado</h3>'+
   channels.map(x=>'<span>'+esc(x.channel)+' · '+x.clients+' clientes · '+clp(x.sales)+' en compras históricas</span>').join('')+
   '<p class="subtle-note">El canal identifica al cliente; no atribuye automáticamente cada venta o gasto publicitario.</p></div>':'')+
  '</section>';
}
export function crmContactModal(state,context,{esc}){
 const name=String(context.name||'');
 const c=(state.insights?.customers||[]).find(x=>contactKey(x.name)===contactKey(name));
 if(!c)return {title:'Cliente no encontrado',form:'<p>No existe una ficha con ese nombre.</p>'};
 const current=state.commercial?.contacts?.[contactKey(name)]||{};
 const chk=current.marketingConsent===true?'checked':'';
 return {title:'Seguimiento · '+esc(c.name),
  hint:'Registra el siguiente contacto sin enviar mensajes automáticamente.',
  form:'<div class="phase3-note full">Este cliente se agrupa por nombre. Si hay dos personas con el mismo nombre, verifica su identidad antes de guardar o contactar.</div>'+
   '<label class="field full"><span>Cliente</span><input name="name" required readonly value="'+esc(c.name)+'"></label>'+
   '<label class="field"><span>Canal de origen (declarado)</span><select name="channel">'+selectOptions(saleChannelOptions,current.channel||'Sin registrar',esc)+'</select></label>'+
   '<label class="field"><span>Próxima fecha de seguimiento</span><input type="date" name="followUpDate" value="'+esc(current.followUpDate||'')+'"></label>'+
   '<label class="field full"><span>Notas internas</span><textarea name="note" maxlength="600" rows="4" placeholder="Preferencias o próxima acción">'+esc(current.note||'')+'</textarea></label>'+
   '<label class="field full phase3-consent"><span>Mensajes comerciales</span><span><input type="checkbox" name="marketingConsent" '+chk+'> La persona autorizó recibir mensajes promocionales</span></label>'+
   '<p class="subtle-note full">Sin autorización, no prepararemos recordatorios promocionales. Los avisos de un pedido existente son una gestión de servicio distinta.</p>'+
   '<div class="form-foot"><button type="button" class="button" data-modal-close>Cancelar</button><button class="button primary" type="submit">Guardar seguimiento</button></div>'+
   '<div class="form-error" id="modalError"></div>'};
}
export function adminPublicCatalogMarkup(state,{esc}){
 if(state.dataBackend!=='postgres')return '';
 const c=commercialState({commercial:state.commercial}),listed=c.publicCodes.length;
 return '<section class="card panel-pad phase3-panel" aria-label="Configuración del catálogo público">'+
   '<div class="section-head"><div><h2>Tu catálogo para clientes</h2>'+
   '<p class="subtle-note">Solo se muestran productos que tú publiques. Los costos, stocks y pedidos nunca salen de tu panel privado.</p></div>'+
   '<a class="button small light" href="/catalogo-publico.html" target="_blank" rel="noopener noreferrer">Abrir catálogo público</a></div>'+
   '<div class="phase3-controls"><label>WhatsApp comercial (con código de país)'+
   '<input type="tel" name="publicCatalogPhone" id="publicCatalogPhone" maxlength="22" value="'+esc(c.publicPhone)+'" placeholder="56912345678"></label>'+
   '<button type="button" id="savePublicCatalogPhone" class="button primary">Guardar contacto</button></div>'+
   '<p class="phase3-note">'+listed+' producto(s) autorizados. Para publicar o retirar uno, abre su ficha desde el catálogo y utiliza «Mostrar en catálogo público».</p>'+
   '</section>';
}
export function publicProductControls(state,product,{esc}){
 if(state.dataBackend!=='postgres'||!product||product.archivedAt)return '';
 const published=(state.commercial?.publicCodes||[]).includes(product.code);
 return '<div class="phase3-product-visibility" role="group" aria-label="Publicación del producto">'+
  '<strong>Visibilidad en el catálogo de clientes</strong><p>'+(
    published?'Este producto está disponible para quienes tengan el enlace público.':
    'Este producto continúa privado. Tus clientes no pueden verlo todavía.')+'</p>'+
  '<button type="button" class="button '+(published?'light':'primary')+'" data-detail-action="toggle-public-product" data-code="'+esc(product.code)+'" data-published="'+(published?'true':'false')+'">'+
    (published?'Ocultar del catálogo público':'Mostrar en catálogo público')+'</button></div>';
}
export function fleetOverviewMarkup(state,{esc}){
 if(state.dataBackend!=='postgres')return '';
 const printers=state.commercial?.printers||[];
 const cards=printers.map(p=>'<div class="phase3-machine"><div><strong>'+esc(p.name)+'</strong>'+
  '<small>'+esc(p.model)+' · '+esc(p.status)+' · '+new Intl.NumberFormat('es-CL',{maximumFractionDigits:2}).format(p.hours)+' horas registradas</small>'+
  (p.note?'<small>'+esc(p.note)+'</small>':'')+'</div>'+
  '<button type="button" class="button small light" data-action="fleet-printer" data-id="'+esc(p.id)+'">Editar</button></div>').join('');
 return '<section class="card panel-pad phase3-panel" aria-label="Gestión manual de impresoras">'+
  '<div class="section-head"><div><h2>Mis impresoras</h2><p class="subtle-note">Prepara el crecimiento del taller con un registro por equipo, su estado y horas acumuladas.</p></div>'+
  '<button type="button" class="button small primary" data-action="fleet-printer">+ Agregar impresora</button></div>'+
  (cards?'<div class="phase3-machines">'+cards+'</div>':'<p class="phase3-note">Aún no registras impresoras en esta sección. Agrega tu primera máquina para comenzar.</p>')+
  '<p class="subtle-note">La información es manual. No inicia impresiones, no accede a Creality Cloud y no modifica pedidos.</p></section>';
}
export function fleetPrinterModal(state,context,{esc}){
 const original=(state.commercial?.printers||[]).find(x=>x.id===context.id)||{};
 return {title:original.id?'Editar impresora':'Registrar impresora',
  hint:'Registro manual para planificar la expansión del taller. No controla equipos.',
  form:'<label class="field"><span>Nombre de la impresora</span><input name="name" required maxlength="70" value="'+esc(original.name||'')+'" placeholder="Ej. Ender taller 1"></label>'+
  '<label class="field"><span>Modelo</span><input name="model" required maxlength="90" value="'+esc(original.model||'')+'" placeholder="Ej. Ender-3 V3 KE"></label>'+
  '<label class="field"><span>Estado</span><select name="status">'+selectOptions(printerStatusOptions,original.status||'Disponible',esc)+'</select></label>'+
  '<label class="field"><span>Horas acumuladas (manual)</span><input name="hours" type="number" min="0" max="10000000" step="0.01" value="'+(original.hours||0)+'"></label>'+
  '<label class="field full"><span>Observaciones</span><textarea name="note" maxlength="300" placeholder="Ej. boquilla de 0,4 mm">'+esc(original.note||'')+'</textarea></label>'+
  '<div class="form-foot"><button type="button" class="button" data-modal-close>Cancelar</button><button class="button primary" type="submit">Guardar impresora</button></div>'+
  '<div class="form-error" id="modalError"></div>'};
}
