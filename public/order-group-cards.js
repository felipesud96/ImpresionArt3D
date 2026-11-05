import {groupOverview} from './order-group-ui.js';
export function orderGroupingToolbar({active,count,icon}){
 return `<div class="order-group-toolbar">
 <button type="button" class="button" data-action="toggle-group-orders">${icon('layers')} ${active?'Cancelar selección':'Agrupar pedidos existentes'}</button>
 ${active?`<div class="order-group-selection-bar"><span>${count} pedidos seleccionados</span>
  <button type="button" class="button primary" data-action="confirm-group-orders" ${count<2?'disabled':''}>Agrupar seleccionados</button></div>`:''}
 </div>${active?'<p class="order-group-explanation">Marca al menos dos pedidos del mismo cliente. No se borrarán sus pagos, empaques ni costos. Podrás desagruparlos.</p>':''}`;
}
// Muestra los mismos círculos del resto de la app, pero preserva la
// distribución de colores de cada artículo dentro de un pedido agrupado.
export function groupedOrderColors(order,{esc,amount,dot}){
 const hasLines=Array.isArray(order.items)&&order.items.length>0;
 const entries=hasLines?order.items:[order];
 const rows=entries.map(entry=>{
  const colors=Array.isArray(entry.colors)?entry.colors.filter(c=>typeof c?.color==='string'&&c.color.trim()):[];
  const chips=colors.length?colors.map(c=>
   `<span class="order-bundle-color">${dot(c.color)}<span>${esc(c.color)}</span></span>`).join(''):
   '<span class="order-bundle-color-missing">Sin color registrado</span>';
  return `<div class="order-bundle-color-row">
   ${hasLines?`<div class="order-bundle-color-product">${esc(entry.product||entry.code||'Artículo')} · ${amount(entry.quantity)} un.</div>`:''}
   <div class="order-bundle-color-chips">${chips}</div>
  </div>`;
 }).join('');
 return `<div class="order-bundle-color-detail" aria-label="Colores seleccionados del pedido">
  <strong>Colores seleccionados</strong>${rows}
 </div>`;
}
export function groupedOrderCard(group,members,{esc,clp,amount,pill,orderSelect,icon,extraStorage,dot}){
 const total=groupOverview(members);
 return `<article class="card order-bundle-card" aria-label="Pedidos agrupados de ${esc(group.client)}">
  <div class="order-bundle-head"><div><span class="eyebrow">AGRUPACIÓN #${Number(group.id)} · ${members.length} pedidos</span>
   <h3>${esc(group.client)}</h3><p>Pedidos ${members.map(m=>'#'+(m.row-5)).join(' · ')}</p></div>
   <button class="button small light" type="button" data-action="ungroup-orders" data-id="${Number(group.id)}">Desagrupar</button></div>
  <div class="order-bundle-totals">
   <div><small>Venta conjunta</small><strong>${clp(total.gross)}</strong></div>
   <div><small>Unidades</small><strong>${amount(total.quantity)}</strong></div>
   <div><small>Ganancia estimada</small><strong>${clp(total.profit)}</strong></div>
   <div><small>Saldo por cobrar</small><strong>${total.balance===null?'Por conciliar':clp(total.balance)}</strong></div>
  </div>
  <div class="order-bundle-lines">${members.map(item=>`
   <div class="order-bundle-item">
    <div class="order-bundle-item-head"><div><small>Pedido #${item.row-5}</small><strong>${esc(item.product||item.code)}</strong>
     <small>${amount(item.quantity)} un. · ${pill(item.status)} · ${pill(item.payment)}</small></div>
     <strong>${clp(item.gross)}</strong></div>
    ${groupedOrderColors(item,{esc,amount,dot})}
    ${item.detail?.trim()?`<div class="order-bundle-note"><strong>Personalización / observaciones:</strong><p>${esc(item.detail)}</p></div>`:''}
    <div class="order-bundle-actions">
     ${['Por hacer','Imprimiendo'].includes(item.status)?`<button class="button small light" type="button" data-action="edit-order" data-row="${item.row}">${icon('edit')} Editar pedido</button>`:''}
     <button class="button small light" type="button" data-action="order-note" data-row="${item.row}">${icon('edit')} Observaciones</button>
     <button class="button small light" type="button" data-action="assign-pack" data-row="${item.row}">${icon('gift')} Bolsas</button>
     ${extraStorage&&Number(item.balance)>0?`<button class="button small primary" type="button" data-action="payment" data-row="${item.row}">Cobrar ${clp(item.balance)}</button>`:''}
     <label class="order-bundle-status">Avance ${orderSelect(item,'status',['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado','Cancelado'])}</label>
    </div>
   </div>`).join('')}</div>
  <p class="order-bundle-footer">Agrupación reversible. Cada pedido conserva su número, cobro, stock, empaque y costo individual.</p>
 </article>`;
}
