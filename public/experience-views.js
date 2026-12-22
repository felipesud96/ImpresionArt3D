import {expensesByCategory,pendingRecurring} from './expense-categories.js';
import {withProfitPerHour,actionTasks,customerOrders,productProfitability,groupPurchasesByMaterial,isoDay} from './experience.js';

export function taskCenterMarkup(state,h){
 const {icon,esc}=h,tasks=actionTasks(state,isoDay(new Date().toISOString()));
 const priority=tasks.slice(0,7);
 const remaining=tasks.length-priority.length;
 return `<section class="card panel-pad task-center section-space" aria-label="Qué necesita atención">
  <div class="section-head"><div><h2>Lo que necesita tu atención</h2><p class="subtle-note">Acciones reales del taller, ordenadas por urgencia.</p></div><span class="task-counter">${tasks.length} pendientes</span></div>
  <div class="task-list">
   ${priority.map(t=>`<div class="task-entry task-${t.kind}">
    <span class="task-indicator">${icon(t.kind==='stock'?'package':t.kind==='cobro'?'wallet':t.kind==='compra'?'shopping':'clock')}</span>
    <div><strong>${esc(t.label)}</strong><small>${esc(t.detail)}</small></div>
    <button class="button small light" type="button" data-task-route="${esc(t.route)}" data-task-action="${esc(t.action||'')}" data-task-row="${Number(t.row)||0}" data-task-color="${esc(t.color||'')}">Resolver</button>
   </div>`).join('')||'<div class="task-empty">¡Todo al día! No encontramos urgencias en los registros disponibles.</div>'}
  </div>
  ${remaining>0?'<p class="subtle-note">Hay '+remaining+' avisos adicionales. Revisa Pedidos y Materiales para verlos.</p>':''}
 </section>`;
}
export function orderListTable(list,h,options={}){
 const {esc,clp,amount,pill}=h;const rows=list||[];
 return `<div class="table-wrap workspace-table"><table class="data-table">
  <thead><tr><th>Pedido</th><th>Cliente / productos</th><th>Estado</th><th>Entrega</th><th>Pago</th><th>Total</th><th>Acciones</th></tr></thead>
  <tbody>${rows.map(o=>`<tr>
    <td><strong>#${Number(o.row)-5}</strong><small>${esc(o.date||'')}</small></td>
    <td><strong>${esc(o.client||'Cliente')}</strong><small>${esc(o.product||o.code||'')}</small><small>${amount(o.quantity)} unidades</small></td>
    <td><select class="dropdown-inline" data-patch="orders" data-row="${o.row}" data-field="status" aria-label="Cambiar estado del pedido #${Number(o.row)-5}">
     ${['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado','Cancelado'].map(v=>`<option value="${esc(v)}" ${o.status===v?'selected':''}>${esc(v)}</option>`).join('')}
    </select></td><td>${esc(o.delivery||'Sin fecha')}</td><td>${pill(o.payment)}</td>
    <td><strong>${clp(o.gross)}</strong></td>
    <td><div class="row-actions">
      <button class="button small" type="button" data-action="order-note" data-row="${o.row}">Detalle</button>
      ${options.canEdit&&['Por hacer','Imprimiendo'].includes(o.status)?`<button class="button small light" type="button" data-action="edit-order" data-row="${o.row}">Editar</button>`:''}
      ${options.canPay&&Number(o.balance)>0?`<button class="button small primary" type="button" data-action="payment" data-row="${o.row}">Registrar pago</button>`:''}
    </div></td></tr>`).join('')||'<tr><td colspan="7">Sin pedidos con estos filtros.</td></tr>'}</tbody>
  </table></div>`;
}
export function filamentListTable(items,h,historyFn,canEdit=true){
 const {esc,clp,amount,pill}=h;
 return `<div class="table-wrap workspace-table"><table class="data-table">
  <thead><tr><th>Filamento</th><th>Acabado</th><th>Físico</th><th>Reservado</th><th>Libre</th><th>Costo/g</th><th>Estado</th><th>Acciones</th></tr></thead>
  <tbody>${(items||[]).map(i=>`<tr>
   <td><strong>${esc(i.color)}</strong><small>${esc(i.tonePalette||'Básicos')} · ${(historyFn?.(i)||[]).length} compras</small></td>
   <td>${esc(i.finish||'Normal')}</td><td>${amount(i.physical)} g</td><td>${amount(i.reserved)} g</td>
   <td><strong>${amount(i.available)} g</strong></td><td>${clp(i.costPerGram)}</td>
   <td>${pill(i.available<0?'COMPRAR':i.available<Number(i.minimum??200)?'STOCK BAJO':'OK')}</td>
   <td><div class="row-actions">${canEdit?`<button class="button small" type="button" data-action="edit-filament-tone" data-color="${esc(i.color)}">Editar</button>`:''}
     <button class="button small light" type="button" data-action="new-purchase" data-color="${esc(i.color)}">Reponer</button></div></td>
  </tr>`).join('')||'<tr><td colspan="8">Sin filamentos registrados.</td></tr>'}</tbody>
 </table></div>`;
}
export function purchaseListTable(items,h){
 const {esc,clp,amount,pill}=h;
 return `<div class="table-wrap workspace-table"><table class="data-table">
 <thead><tr><th>Compra</th><th>Proveedor</th><th>Fecha</th><th>Cantidad</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr></thead>
 <tbody>${(items||[]).map(p=>`<tr>
  <td><strong>${esc(p.description||p.color||p.category)}</strong><small>${esc(p.category||'Compra')}</small></td>
  <td>${esc(p.supplier||'—')}</td><td>${esc(p.date||'—')}</td>
  <td>${p.category==='Filamento'?amount(p.grams)+' g':amount(p.rolls)+' un.'}</td>
  <td><strong>${clp(p.total)}</strong></td><td>${pill(p.received?'Recibido':'Por recibir')}</td>
  <td><div class="row-actions"><label class="table-check"><input type="checkbox" data-received="${p.row}" ${p.received?'checked':''}> Recibido</label>
   <button class="button small light" data-action="paid-quotas" data-row="${p.row}">Cuotas</button>
   ${p.category==='Insumos'&&!p.packagingLink?`<button class="button small" data-action="link-packaging" data-row="${p.row}">Vincular</button>`:''}
  </div></td></tr>`).join('')||'<tr><td colspan="7">Aún no hay compras.</td></tr>'}</tbody>
 </table></div>`;
}
export function clientListTable(clients,h){
 const {esc,clp,amount}=h;
 return `<div class="table-wrap workspace-table"><table class="data-table">
 <thead><tr><th>Cliente</th><th>Pedidos</th><th>Ventas</th><th>Pagado</th><th>Último pedido</th><th>Acciones</th></tr></thead>
 <tbody>${(clients||[]).map(c=>`<tr>
  <td><strong>${esc(c.name)}</strong><small>${esc(c.phone||'')}</small></td>
  <td>${amount(c.orders)}</td><td>${clp(c.sales)}</td><td>${clp(c.paidSales)}</td><td>${esc(c.lastDate||'—')}</td>
  <td><div class="row-actions">
   <button class="button small primary" type="button" data-action="client-detail" data-query="${esc(c.name)}">Ver ficha</button>
   <button class="button small light" type="button" data-action="repeat-order" data-row="${c.lastOrderRow}">Repetir</button>
  </div></td></tr>`).join('')||'<tr><td colspan="6">Sin clientes.</td></tr>'}</tbody>
 </table></div>`;
}
export function clientDetailMarkup(state,name,h){
 const {esc,clp,amount,pill,icon}=h;const c=customerOrders(state,name);
 const phone=String(c.phone||'').replace(/\D/g,'');
 return `<div class="client-dossier">
 <div class="client-dossier-hero"><span class="client-avatar">${esc(name[0]?.toUpperCase()||'C')}</span><div><strong>${esc(name)}</strong><p>${c.orders.length} pedido(s) registrado(s)${phone?' · '+esc(c.phone):''}</p></div></div>
 <div class="cards-three client-dossier-metrics">
  <div><span>Ventas</span><strong>${clp(c.sales)}</strong></div>
  <div><span>Abonos / pagos</span><strong>${clp(c.paid)}</strong></div>
  <div><span>Saldo pendiente</span><strong>${clp(c.balance)}</strong></div>
 </div>
 <div class="section-head"><h3>Historial de pedidos</h3><button type="button" class="button small" data-detail-action="client-orders" data-query="${esc(name)}">Ver todos</button></div>
 <div class="client-history">${c.orders.slice(0,20).map(o=>`<div class="client-history-row">
  <div><strong>Pedido #${Number(o.row)-5} · ${esc(o.product||o.code)}</strong><small>${esc(o.date||'')} · ${amount(o.quantity)} unidades · ${esc(o.status)}</small></div>
  <span>${clp(o.gross)}</span><button type="button" class="button small light" data-detail-action="repeat-order" data-row="${o.row}">Repetir</button>
 </div>`).join('')||'<p>No hay pedidos asociados.</p>'}</div>
 <div class="client-dossier-actions">
  <button type="button" class="button light" data-detail-action="crm-contact" data-query="${esc(name)}">Gestionar seguimiento</button>
  ${phone?`<a class="button light" target="_blank" rel="noopener noreferrer" href="https://wa.me/${encodeURIComponent(phone)}">WhatsApp</a>`:''}
  ${c.orders.length?`<button type="button" class="button primary" data-detail-action="repeat-order" data-row="${c.orders[0].row}">${icon('refresh')} Repetir último pedido</button>`:''}
 </div></div>`;
}
export function profitabilityMarkup(state,h){
 const {esc,clp,amount}=h,summary=withProfitPerHour(productProfitability(state),state.products);
 const best=[...summary].filter(x=>x.profitPerHour!==null&&x.units>=1).sort((a,b)=>b.profitPerHour-a.profitPerHour)[0];
 return `<section class="card panel-pad section-space" aria-label="Rentabilidad por producto">
  <div class="section-head"><div><h2>Rentabilidad por producto</h2><p class="subtle-note">Utilidad estimada por artículo vendido, con los costos registrados en cada pedido. «Por hora» divide la utilidad por las horas de impresión: mientras más alta, mejor aprovecha tu impresora.${best?` Hoy lo que más conviene: <strong>${esc(best.name)}</strong> (${clp(best.profitPerHour)} por hora).`:''}</p></div></div>
  <div class="table-wrap workspace-table"><table class="data-table"><thead><tr>
   <th>Producto</th><th>Unidades</th><th>Ventas</th><th>Utilidad estimada</th><th>Margen</th><th>Utilidad por hora</th></tr></thead>
   <tbody>${summary.slice(0,40).map(p=>`<tr><td><strong>${esc(p.name)}</strong><small>${esc(p.code)}</small></td>
   <td>${amount(p.units)}</td><td>${clp(p.sales)}</td><td><strong>${clp(p.profit)}</strong></td>
   <td><span class="margin-pill ${p.margin<0?'negative':''}">${(p.margin*100).toFixed(1)}%</span></td><td>${p.profitPerHour===null?'—':clp(p.profitPerHour)}</td></tr>`).join('')||'<tr><td colspan="6">Todavía no existen ventas para analizar.</td></tr>'}</tbody>
  </table></div>
 </section>`;
}

// Finanzas: gastos fijos pendientes del mes y gastos por categoría.
export function financeExpensesMarkup({expenses,recurring,monthId,todayId,accumulated,clp,esc}){
  const cats=expensesByCategory(expenses,accumulated?null:monthId,todayId),total=cats.reduce((a,c)=>a+c.amount,0);
  const pending=accumulated?[]:pendingRecurring(recurring,todayId);
  const showPending=!accumulated&&monthId===todayId;
  return `${showPending&&pending.length?`<div class="fixed-expenses"><strong>Gastos fijos de este mes</strong>${pending.map(t=>`<div class="fixed-expense-row"><span>${esc(t.note)} <small>${esc(t.category)}</small></span><span>${clp(t.amount)}</span><button type="button" class="button small" data-action="expense" data-recurring="${esc(t.id)}">Registrar</button></div>`).join('')}</div>`:''}${cats.length?`<div class="expense-categories"><strong>En qué se fueron los gastos</strong>${cats.map(c=>`<div class="expense-cat-row"><span>${esc(c.category)}</span><div class="expense-cat-bar"><i style="width:${Math.max(4,Math.round(c.amount/total*100))}%"></i></div><b>${clp(c.amount)}</b></div>`).join('')}</div>`:''}`;
}
