// Vistas operativas. Reciben un resumen ya autorizado y nunca tocan credenciales.
import {crealityCloudCard} from './creality-cloud.js';
import {summarizeOrderItemColors} from './order-lines.js';
export function productionPage(state,h,search='',printerUrl){
 const {pageHead,icon,esc,amount,pill}=h;
 const prod=state.insights?.production||{columns:[],pendingHours:0,pendingOrders:0,late:0};
 const next={'Por hacer':'Imprimiendo','Imprimiendo':'Impreso','Impreso':'Por entregar','Por entregar':'Entregado'};
 const q=search.toLocaleLowerCase('es-CL');
 return `${pageHead('Producción','Pedidos organizados por etapa y fecha comprometida.')}
 ${crealityCloudCard({...h,printerUrl})}
 <div class="cards-four"><div class="card metric"><span class="metric-label">Pedidos activos</span><div class="metric-value">${amount(prod.pendingOrders)}</div></div>
 <div class="card metric"><span class="metric-label">Horas estimadas</span><div class="metric-value">${amount(prod.pendingHours)} h</div></div>
 <div class="card metric"><span class="metric-label">Entregas atrasadas</span><div class="metric-value">${amount(prod.late)}</div></div></div>
 <div class="toolbar"><div class="search">${icon('search')}<input id="searchInput" placeholder="Buscar pedido o cliente" value="${esc(search)}"></div></div>
 <div class="production-board">${prod.columns.map(c=>{
 const list=c.orders.filter(o=>[o.product,o.client,o.code,...(o.items||[]).map(i=>i.product+' '+i.code)].join(' ').toLocaleLowerCase('es-CL').includes(q));
 return `<section class="production-column"><div class="production-title"><h3>${esc(c.status)}</h3><span>${list.length}</span></div>
 ${list.map(o=>`<article class="card production-ticket ${o.overdue?'overdue':''}">
  <span class="eyebrow">Pedido #${o.row-5} · ${amount(o.hours)} h</span>
  <strong>${esc(o.product)}</strong><p>${esc(o.client)} · ${amount(o.quantity)} unidades</p>
  ${o.items?.length?`<div class="production-ticket-items">${summarizeOrderItemColors(o.items).map(item=>`<small>${esc(item.product)} · ${amount(item.quantity)} un. ${item.colors?.length?'· '+item.colors.map(c=>amount(c.quantity)+' × '+esc(c.color)).join(', '):item.recipe?'· '+esc(item.recipe):''}</small>`).join('')}</div>`:o.variant?`<small>${esc(o.variant)}</small>`:''}
  <small class="${o.overdue?'neg':''}">${o.delivery?'Entrega: '+esc(o.delivery):'Sin fecha comprometida'}${o.overdue?' · ATRASADO':''}</small>
  <div class="production-ticket-actions"><button class="button small" data-action="order-meta" data-row="${o.row}">Fecha</button><button class="button small primary" data-action="advance-order" data-row="${o.row}" data-status="${esc(next[o.status])}">${icon('check')} ${esc(next[o.status])}</button></div>
 </article>`).join('')}
 ${list.length?'':'<div class="production-empty">No hay pedidos aquí.</div>'}</section>`}).join('')}</div>`;
}
export function inventoryOverview(state,h){
 const {pageHead,icon,esc,amount,clp,pill}=h;
 const color=state.inventory||[],packing=state.packaging?.items||[],needs=state.insights?.reorder||[];
 const budget=needs.reduce((v,x)=>v+x.buy*x.costPerUnit,0);
 return `${pageHead('Inventario general','Materiales, bolsas y cajas en un panel, con alertas y sugerencias de compra.')}
 <div class="cards-four">
 <div class="card metric"><span class="metric-label">Colores</span><div class="metric-value">${color.length}</div></div>
 <div class="card metric"><span class="metric-label">Tipos de empaque</span><div class="metric-value">${packing.length}</div></div>
 <div class="card metric"><span class="metric-label">Alertas</span><div class="metric-value">${needs.length}</div></div>
 <div class="card metric"><span class="metric-label">Presupuesto de reposición</span><div class="metric-value">${clp(budget)}</div><small>Solo hasta los mínimos registrados</small></div></div>
 <div class="content-split section-space">
 <section class="card panel-pad"><div class="section-head"><h2>Filamentos</h2><a class="section-link" href="#filamentos">Detalle ${icon('chevron')}</a></div>
 ${color.map(x=>`<div class="pnl-row"><span>${esc(x.color)} · ${amount(x.available)} g</span>${pill(x.available<(x.minimum??200)?'STOCK BAJO':'OK')}</div>`).join('')}</section>
 <section class="card panel-pad"><div class="section-head"><h2>Empaques</h2><a class="section-link" href="#empaques">Detalle ${icon('chevron')}</a></div>
 ${packing.map(x=>`<div class="pnl-row"><span>${esc(x.name)} · ${amount(x.available)} un.</span>${pill(x.status)}</div>`).join('')}
 ${packing.length?'':'<p class="subtle-note">Aún no has creado empaques.</p>'}</section></div>
 <section class="card panel-pad section-space"><div class="section-head"><h2>Qué comprar</h2><span class="subtle-note">Según stock disponible y mínimos</span></div>
 ${needs.map(x=>`<div class="pnl-row"><span>${esc(x.name)} · ${esc(x.type)}<br><small>Hay ${amount(x.available)} ${esc(x.unit)}, mínimo ${amount(x.minimum)}</small></span><strong>Comprar ${amount(x.buy)} ${esc(x.unit)} · ${clp(x.buy*x.costPerUnit)}</strong></div>`).join('')}
 ${needs.length?'':'<p class="subtle-note">Todo está por encima de los mínimos.</p>'}
 <p class="subtle-note">Los imanes y otros insumos todavía se registran como costo por producto, no como stock físico por unidad. No estamos suponiendo cantidades inexistentes.</p></section>`;
}
export function customersPage(state,h,search=''){
 const {pageHead,icon,esc,amount,clp}=h;
 const q=search.toLocaleLowerCase('es-CL');
 const list=(state.insights?.customers||[]).filter(c=>[c.name,c.phone,...c.products].join(' ').toLocaleLowerCase('es-CL').includes(q));
 return `${pageHead('Mis clientes','Consulta historial, montos y repite pedidos desde una sola ficha.')}
 <div class="toolbar"><div class="search">${icon('search')}<input id="searchInput" placeholder="Buscar cliente o producto" value="${esc(search)}"></div><span>${list.length} clientes</span></div>
 <div class="client-grid">${list.map(c=>`<article class="card client-card">
 <div class="client-card-top"><span class="client-avatar">${esc(c.name[0]?.toUpperCase()||'C')}</span><div><strong>${esc(c.name)}</strong><small>Último pedido: ${esc(c.lastDate||'—')}</small></div></div>
 <div class="mini-stats"><div><label>Pedidos</label><strong>${amount(c.orders)}</strong></div><div><label>Total vendido</label><strong>${clp(c.sales)}</strong></div><div><label>Pagado</label><strong>${clp(c.paidSales)}</strong></div></div>
 <p class="muted">Productos: ${esc(c.products.join(', ')||'Sin datos')}</p>
 <div class="client-actions"><button class="button small primary" data-action="repeat-order" data-row="${c.lastOrderRow}">${icon('refresh')} Repetir pedido</button><button class="button small" data-action="client-orders" data-query="${esc(c.name)}">Ver pedidos</button></div>
 ${c.phone?`<a class="text-link" href="https://wa.me/${encodeURIComponent(String(c.phone).replace(/[^0-9]/g,''))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`:''}
 </article>`).join('')}</div>
 ${list.length?'':'<div class="card empty">Todavía no hay clientes con ese nombre.</div>'}
 <div class="settings-note section-space">Los clientes se identifican por nombre. Dos personas con exactamente el mismo nombre pueden aparecer juntas. No es un identificador personal único.</div>`;
}
