// Pantalla de trabajo de cotizaciones. No se confunden con pedidos ni abonos.
export const quoteDraftsMarkup=(items,{esc,clp,icon,backend})=>{
 const list=[...(items||[])].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
 const counts=Object.fromEntries(['Borrador','Enviada','Aceptada','Rechazada'].map(s=>[s,list.filter(x=>x.status===s).length]));
 return `<div class="quote-drafts-page">
 <header class="page-head"><div><div class="kicker">IMPRESIONART3D / VENTAS</div><h1>Mis cotizaciones</h1><p class="page-subtitle">Guarda tus propuestas, retómalas y conviértelas en pedidos cuando el cliente confirme.</p></div>
 <div class="button-row"><button type="button" class="button primary" data-action="quote">+ Nueva cotización</button>${backend==='postgres'?'<button type="button" class="button light" data-action="quote-multi">+ Cotizar varios productos</button>':''}</div></header>
 ${backend!=='postgres'?'<div class="quote-drafts-notice" role="note">Estas cotizaciones se conservan en este navegador. Para acceder desde varios dispositivos y tener respaldo en el servidor, debes utilizar PostgreSQL. No borres los datos de este navegador.</div>':''}
 <div class="quote-draft-summary">${Object.entries(counts).map(([status,count])=>`<div><small>${status}</small><strong>${count}</strong></div>`).join('')}</div>
 <div class="quote-draft-grid">${list.map(q=>`<article class="card quote-draft-card">
  <div class="quote-draft-head"><span class="quote-status quote-status-${esc(q.status)}">${esc(q.status)}</span><small>Actualizada: ${esc((q.updatedAt||'').slice(0,10))}</small></div>
  <h3>${esc(q.customer)}</h3><p>${q.items?.length>1?esc((q.items[0].name||q.items[0].code)+' y '+(q.items.length-1)+' más'):esc(q.productName||q.code)} · ${q.quantity} unidad(es)</p>
  <div class="quote-draft-total">${q.total==null?'Sin calcular':clp(q.total)}</div>
  ${q.status==='Aceptada'?'<p class="quote-draft-complete">Convertida en pedido #'+(Number(q.acceptedOrderRow)-5)+'</p>':''}
  <div class="quote-draft-actions">
   ${q.status!=='Aceptada'? `<button type="button" class="button small primary" data-action="quote-open" data-id="${esc(q.id)}">Abrir / editar</button>`:''}
   ${q.items?.length?`<button type="button" class="button small light" data-action="quote-image" data-id="${esc(q.id)}">Imagen</button>`:''}
   ${q.status==='Borrador'? `<button type="button" class="button small light" data-action="quote-send" data-id="${esc(q.id)}">Marcar enviada</button>`:''}
   ${['Enviada','Rechazada'].includes(q.status)? `<button type="button" class="button small light" data-action="quote-draft-status" data-id="${esc(q.id)}" data-status="Borrador">Volver a borrador</button>`:''}
   ${['Borrador','Enviada'].includes(q.status)? `<button type="button" class="button small" data-action="quote-accept" data-id="${esc(q.id)}">Crear pedido al aceptar</button>`:''}
   ${q.status!=='Aceptada'?`<button type="button" class="button small light" data-action="quote-draft-status" data-id="${esc(q.id)}" data-status="Rechazada">Rechazada</button><button type="button" class="button small light" data-action="quote-remove" data-id="${esc(q.id)}">Eliminar</button>`:''}
  </div>
 </article>`).join('')||'<div class="card panel-pad quote-drafts-empty"><h2>Comienza con tu primera cotización</h2><p>Podrás guardarla como borrador, modificarla y enviarla más adelante.</p><button type="button" class="button primary" data-action="quote">Crear cotización</button></div>'}</div></div>`;
};
