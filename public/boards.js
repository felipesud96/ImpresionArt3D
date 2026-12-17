// Vistas operativas. Reciben un resumen ya autorizado y nunca tocan credenciales.
import {crealityCloudCard} from './creality-cloud.js';
import {summarizeOrderItemColors} from './order-lines.js';
import {clientListTable} from './experience-views.js';
import {isoDay,customerInsight,filterCustomers,CUSTOMER_SEGMENTS} from './experience.js';
export function productionPage(state,h,search='',printerUrl){
 const {pageHead,icon,esc,amount,pill}=h;
 const boardFilter=h.productionFilter||'Todos';
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const dayDiff=day=>day?Math.round((Date.parse(day+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000):Infinity;
 const include=o=>boardFilter==='Todos'||(boardFilter==='Atrasados'?Boolean(o.overdue||dayDiff(isoDay(o.delivery))<0):boardFilter==='Próximas'?dayDiff(isoDay(o.delivery))>=0&&dayDiff(isoDay(o.delivery))<=3:true);
 const prod=state.insights?.production||{columns:[],pendingHours:0,pendingOrders:0,late:0};
 const next={'Por hacer':'Imprimiendo','Imprimiendo':'Impreso','Impreso':'Por entregar','Por entregar':'Entregado'};
 const q=search.toLocaleLowerCase('es-CL');
 return `${pageHead('Producción','Pedidos organizados por etapa y fecha comprometida.')}
 <div class="cards-four"><div class="card metric"><span class="metric-label">Pedidos activos</span><div class="metric-value">${amount(prod.pendingOrders)}</div></div>
 <div class="card metric"><span class="metric-label">Horas estimadas</span><div class="metric-value">${amount(prod.pendingHours)} h</div></div>
 <div class="card metric"><span class="metric-label">Entregas atrasadas</span><div class="metric-value">${amount(prod.late)}</div></div></div>
 <div class="toolbar"><div class="search">${icon('search')}<input id="searchInput" placeholder="Buscar pedido o cliente" value="${esc(search)}"></div></div>
 <div class="production-filter-bar" role="group" aria-label="Filtrar la cola de producción">
  ${['Todos','Próximas','Atrasados'].map(v=>`<button type="button" data-production-filter="${v}" class="${boardFilter===v?'selected':''}" aria-pressed="${boardFilter===v}">${v}</button>`).join('')}
  <span class="subtle-note">Arrastra una tarjeta a otra columna o cambia su estado desde el selector.</span>
 </div>
 <div class="production-board" data-production-board>${prod.columns.map(c=>{
 const list=c.orders.filter(o=>include(o)&&[o.product,o.client,o.code,...(o.items||[]).map(i=>i.product+' '+i.code)].join(' ').toLocaleLowerCase('es-CL').includes(q));
 return `<section class="production-column" data-production-stage="${esc(c.status)}"><div class="production-title"><h3>${esc(c.status)}</h3><span>${list.length}</span></div>
 ${list.map(o=>`<article draggable="true" data-production-card="${o.row}" class="card production-ticket ${o.overdue?'overdue':''}">
  <span class="eyebrow">Pedido #${o.row-5} · ${amount(o.hours)} h</span>
  <strong>${esc(o.product)}</strong><p>${esc(o.client)} · ${amount(o.quantity)} unidades</p>
  ${o.items?.length?`<div class="production-ticket-items">${summarizeOrderItemColors(o.items).map(item=>`<small>${esc(item.product)} · ${amount(item.quantity)} un. ${item.colors?.length?'· '+item.colors.map(c=>amount(c.quantity)+' × '+esc(c.color)).join(', '):item.recipe?'· '+esc(item.recipe):''}</small>`).join('')}</div>`:o.variant?`<small>${esc(o.variant)}</small>`:''}
  <small class="${o.overdue?'neg':''}">${o.delivery?'Entrega: '+esc(o.delivery):'Sin fecha comprometida'}${o.overdue?' · ATRASADO':''}</small>
  <div class="production-ticket-actions"><label class="production-status-quick">Mover a <select aria-label="Estado del pedido #${o.row-5}" data-production-status="${o.row}">${['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado'].map(status=>`<option value="${esc(status)}" ${status===o.status?'selected':''}>${esc(status)}</option>`).join('')}</select></label><button class="button small" data-action="order-meta" data-row="${o.row}">Fecha</button><button class="button small primary" data-action="advance-order" data-row="${o.row}" data-status="${esc(next[o.status])}">${icon('check')} ${esc(next[o.status])}</button></div>
 </article>`).join('')}
 ${list.length?'':'<div class="production-empty">No hay pedidos aquí.</div>'}</section>`}).join('')}</div>
 ${crealityCloudCard({...h,printerUrl})}
 ${h.fleetPanel||''}
 ${h.productionTracking||''}`;
}
export function inventoryOverview(state,h){
 const {pageHead,icon,esc,amount,clp,pill}=h;
 const color=state.inventory||[],packing=state.packaging?.items||[],needs=state.insights?.reorder||[];
 const budget=needs.reduce((v,x)=>v+x.buy*x.costPerUnit,0);
 return `${pageHead('Centro de materiales','Filamentos, insumos, empaques y compras conectados en un mismo lugar.')}<div class="quick-row material-quick-actions"><button type="button" class="button primary" data-action="new-purchase">${icon('plus')} Comprar filamento</button><button type="button" class="button light" data-action="new-pack-purchase">${icon('gift')} Comprar insumos</button><a class="button light" href="#compras">${icon('wallet')} Historial de compras</a></div>
 <div class="cards-four">
 <div class="card metric"><span class="metric-label">Colores</span><div class="metric-value">${color.length}</div></div>
 <div class="card metric"><span class="metric-label">Tipos de materiales</span><div class="metric-value">${packing.length}</div></div>
 <div class="card metric"><span class="metric-label">Alertas</span><div class="metric-value">${needs.length}</div></div>
 <div class="card metric"><span class="metric-label">Presupuesto de reposición</span><div class="metric-value">${clp(budget)}</div><small>Solo hasta los mínimos registrados</small></div></div>
 <div class="content-split section-space">
 <section class="card panel-pad"><div class="section-head"><h2>Filamentos</h2><a class="section-link" href="#filamentos">Detalle ${icon('chevron')}</a></div>
 ${color.map(x=>`<div class="pnl-row"><span>${esc(x.color)} · ${amount(x.available)} g</span>${pill(x.available<(x.minimum??200)?'STOCK BAJO':'OK')}</div>`).join('')}</section>
 <section class="card panel-pad"><div class="section-head"><h2>Insumos y empaques</h2><a class="section-link" href="#empaques">Detalle ${icon('chevron')}</a></div>
 ${packing.map(x=>`<div class="pnl-row"><span>${esc(x.name)} · ${amount(x.available)} un.</span>${pill(x.status)}</div>`).join('')}
 ${packing.length?'':'<p class="subtle-note">Aún no has registrado insumos ni empaques.</p>'}</section></div>
 <section class="card panel-pad section-space"><div class="section-head"><h2>Qué comprar</h2><span class="subtle-note">Según stock disponible y mínimos</span></div>
 ${needs.map(x=>`<div class="pnl-row"><span>${esc(x.name)} · ${esc(x.type)}<br><small>Hay ${amount(x.available)} ${esc(x.unit)}, mínimo ${amount(x.minimum)}</small></span><strong>Comprar ${amount(x.buy)} ${esc(x.unit)} · ${clp(x.buy*x.costPerUnit)}</strong></div>`).join('')}
 ${needs.length?'':'<p class="subtle-note">Todo está por encima de los mínimos.</p>'}
 <p class="subtle-note">Los insumos opcionales se descuentan al incluirlos en pedidos; los empaques se asignan a cada entrega.</p></section>`;
}
export function customersPage(state,h,search=''){
 const {pageHead,icon,esc,amount,clp}=h;
 const mode=h.viewMode?.('clientes')||'cards';
 const q=search.toLocaleLowerCase('es-CL');
 const todayIso=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const segment=h.customerSegment||'todos';
 const all=(state.insights?.customers||[]).map(c=>customerInsight(c,todayIso));
 const list=filterCustomers(all,segment).filter(c=>[c.name,c.phone,...c.products].join(' ').toLocaleLowerCase('es-CL').includes(q));
 const badges=c=>`${c.recurring?'<span class="pill ok">Recurrente</span>':''}${c.inactive?'<span class="pill warn">Hace '+c.daysSince+' días sin comprar</span>':''}`;
 return `${pageHead('Mis clientes','Consulta historial, montos y repite pedidos desde una sola ficha.')}
 <div class="toolbar"><div class="search">${icon('search')}<input id="searchInput" placeholder="Buscar cliente o producto" value="${esc(search)}"></div><div class="tabs">${CUSTOMER_SEGMENTS.map(([id,label])=>`<button class="${id===segment?'active':''}" data-segment="${id}">${esc(label)}${id==='recurrentes'?' ('+all.filter(c=>c.recurring).length+')':id==='inactivos'?' ('+all.filter(c=>c.inactive).length+')':''}</button>`).join('')}</div><span>${list.length} clientes</span></div>
 ${h.crmPanel||''}
 ${h.viewModeControls?.('clientes')||''}${mode==='table'?clientListTable(list,h):`<div class="client-grid">${list.map(c=>`<article class="card client-card">
 <div class="client-card-top"><span class="client-avatar">${esc(c.name[0]?.toUpperCase()||'C')}</span><div><strong>${esc(c.name)}</strong><small>Último pedido: ${esc(c.lastDate||'—')}</small></div></div>
 <div class="order-chips">${badges(c)}</div>
 <div class="mini-stats"><div><label>Pedidos</label><strong>${amount(c.orders)}</strong></div><div><label>Total vendido</label><strong>${clp(c.sales)}</strong></div><div><label>Ticket promedio</label><strong>${clp(c.avgTicket)}</strong></div></div>
 <p class="muted">Productos: ${esc(c.products.join(', ')||'Sin datos')}</p>
 <div class="client-actions"><button class="button small primary" data-action="client-detail" data-query="${esc(c.name)}">Ver ficha</button><button class="button small light" data-action="crm-contact" data-query="${esc(c.name)}">Seguimiento</button><button class="button small light" data-action="repeat-order" data-row="${c.lastOrderRow}">${icon('refresh')} Repetir pedido</button><button class="button small" data-action="client-orders" data-query="${esc(c.name)}">Ver pedidos</button></div>
 ${c.phone?`<a class="text-link" href="https://wa.me/${encodeURIComponent(String(c.phone).replace(/[^0-9]/g,''))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`:''}
 </article>`).join('')}</div>`}
 ${list.length?'':'<div class="card empty">Todavía no hay clientes con ese nombre.</div>'}
 <div class="settings-note section-space">Los clientes se identifican por nombre. Dos personas con exactamente el mismo nombre pueden aparecer juntas. No es un identificador personal único.</div>`;
}
