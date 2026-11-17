import {buildSalesAnalytics,catalogPriceComparison,ANALYTICS_PERIODS,ANALYTICS_SORTS} from './sales-analytics.js';
const pct=value=>value===null?'—':new Intl.NumberFormat('es-CL',{style:'percent',maximumFractionDigits:1}).format(value);
const number=value=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:1}).format(Number(value)||0);
const fmtDate=value=>{if(!value)return '';const date=new Date(value);return Number.isNaN(date.getTime())?'':date.toISOString().slice(0,10)};
const metric=(label,value,note='')=>`<article class="card analytics-kpi"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`;
const opt=(pairs,current)=>pairs.map(([value,label])=>`<option value="${value}" ${value===current?'selected':''}>${label}</option>`).join('');
export function salesAnalyticsMarkup(state,opts,{esc,clp}){
 const model=buildSalesAnalytics(state.sales,state.products,opts);
 const fmt=v=>v===null?'Sin datos':clp(v);
 const choice=(name,label,pairs,current)=>`<label class="analytics-field"><span>${label}</span><select id="${name}" data-analytics-filter="${name}">${opt(pairs,current)}</select></label>`;
 const filters=`<div class="analytics-filterbar">
  ${choice('period','Período',ANALYTICS_PERIODS,opts.period||'all')}
  ${choice('status','Pedidos', [['all','Todos excepto cancelados'],['delivered','Solo entregados'],['paid','Solo pagados']],opts.status||'all')}
  ${choice('group','Agrupar por', [['product','Producto principal'],['variant','Variante / tamaño']],opts.group||'product')}
  ${choice('sort','Ordenar ranking',ANALYTICS_SORTS,opts.sort||'units')}
  <div class="analytics-custom-dates" ${opts.period==='custom'?'':'hidden'}>
   <label class="analytics-field"><span>Desde</span><input type="date" id="from" data-analytics-filter="from" value="${esc(opts.from||'')}"></label>
   <label class="analytics-field"><span>Hasta</span><input type="date" id="to" data-analytics-filter="to" value="${esc(opts.to||'')}"></label>
  </div>
 </div>`;
 if(model.error)return `<section class="analytics-page"><div class="page-head"><div><div class="kicker">FINANZAS / ESTADÍSTICAS</div><h1>Estadísticas de productos</h1></div></div>${filters}<div class="card analytics-notice">${esc(model.error)}</div></section>`;
 const {totals,rows,top}=model;
 const valueKey=model.sort;
 const max=Math.max(1,...top.map(x=>Math.max(0,Number(x[valueKey])||0)));
 const best=rows.slice().sort((a,b)=>Number(b.profit??-Infinity)-Number(a.profit??-Infinity))[0];
 const bestseller=rows.slice().sort((a,b)=>b.units-a.units)[0];
 const chart=top.length?`<div class="analytics-chart" role="img" aria-label="Ranking de productos por ${esc(ANALYTICS_SORTS.find(([key])=>key===valueKey)?.[1]||'ventas')}">
 ${top.map((x,i)=>{
  const v=x[valueKey],width=v===null?0:Math.max(0,Math.round((Math.max(0,v)/max)*100));
  const display=valueKey==='margin'?pct(v):['profit','unitProfit','revenue'].includes(valueKey)?fmt(v):v===null?'Sin datos':number(v);
  return `<div class="analytics-bar-row"><span class="analytics-rank">${i+1}</span><span class="analytics-bar-name" title="${esc(x.name)}">${esc(x.name)}</span>
   <div class="analytics-bar-track"><span style="width:${width}%"></span></div><strong>${display}</strong></div>`;
 }).join('')}</div>`:'<div class="analytics-empty">Todavía no hay pedidos registrados para estos filtros.</div>';
 const table=rows.length?`<div class="analytics-table-wrap"><table class="data-table analytics-table">
  <thead><tr><th>Producto</th><th>Unidades</th><th>Pedidos</th><th>Ventas brutas</th><th>Costo estimado</th><th>Utilidad estimada</th><th>Margen</th><th>Precio medio / unidad</th></tr></thead>
  <tbody>${rows.map(row=>`<tr>
   <td><strong>${esc(row.name)}</strong><small>${esc(row.code)}${row.variants>1?' · '+row.variants+' variantes':''}</small></td>
   <td>${number(row.units)}</td><td>${number(row.orders)}</td><td>${fmt(row.revenue)}</td><td>${fmt(row.cost)}</td>
   <td class="${row.profit!==null&&row.profit<0?'analytics-negative':''}">${fmt(row.profit)}</td>
   <td>${pct(row.margin)}</td><td>${fmt(row.price)}</td>
  </tr>`).join('')}</tbody></table></div>`:'<p class="analytics-empty">No hay ventas para el período seleccionado.</p>';
 const catalogRows=catalogPriceComparison(state.products,{sort:'margin',limit:12});
 const catalogTable=catalogRows.length?`<div class="analytics-table-wrap"><table class="data-table analytics-table">
  <thead><tr><th>Producto actual</th><th>Precio de catálogo</th><th>Costo unitario estimado</th><th>Utilidad / unidad</th><th>Margen teórico</th></tr></thead>
  <tbody>${catalogRows.map(p=>`<tr><td><strong>${esc(p.name)}</strong><small>${esc(p.code)}</small></td>
   <td>${clp(p.price)}</td><td>${fmt(p.cost)}</td>
   <td class="${p.profit!==null&&p.profit<0?'analytics-negative':''}">${fmt(p.profit)}</td><td>${pct(p.margin)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="analytics-empty">Configura costos y precios en el Catálogo para comparar.</p>';
 return `<section class="analytics-page">
  <div class="page-head"><div><div class="kicker">IMPRESIONART3D / FINANZAS</div><h1>Estadísticas de productos</h1>
   <p class="page-subtitle">Descubre qué se vende más, qué factura más y qué deja mejor utilidad.</p></div></div>
  ${state.dataBackend==='demo'?'<p class="analytics-demo">Modo demostración: cifras ficticias, no representan tus ventas reales.</p>':''}
  ${filters}
  <div class="analytics-metrics">
   ${metric('Facturación bruta',clp(totals.revenue),'Pedidos seleccionados, sin cancelados')}
   ${metric('Unidades vendidas',number(totals.units),number(totals.orders)+' pedidos')}
   ${metric('Utilidad estimada',fmt(totals.profit),totals.costComplete?'Después de costo de fabricación y empaques':'Faltan costos históricos para algunas líneas')}
   ${metric('Ticket medio',clp(totals.averageOrder),'Ingreso bruto promedio por pedido')}
  </div>
  <div class="analytics-highlights">
   <article class="card analytics-spotlight"><span>Más vendido · unidades</span><strong>${bestseller?esc(bestseller.name):'Sin registros'}</strong><small>${bestseller?number(bestseller.units)+' unidades':'—'}</small></article>
   <article class="card analytics-spotlight"><span>Mayor utilidad histórica estimada</span><strong>${best&&best.profit!==null?esc(best.name):'Sin costos suficientes'}</strong><small>${best&&best.profit!==null?clp(best.profit):'—'}</small></article>
  </div>
  <section class="card analytics-section"><div class="analytics-heading"><div><h2>Top de productos</h2>
   <p>El ranking cambia según el período, el estado y la variable que elijas.</p></div><span>${rows.length} producto(s)</span></div>${chart}</section>
  <section class="card analytics-section"><div class="analytics-heading"><div><h2>Detalle del rendimiento</h2>
   <p>Compara unidades, ingresos, costos, margen y precio medio de cada producto.</p></div></div>${table}</section>
  <section class="card analytics-section"><div class="analytics-heading"><div><h2>Costo vs. precio actual del catálogo</h2>
   <p>Comparación teórica de las recetas actuales; puede diferir del costo histórico de cada venta.</p></div>
   <a class="button small light" href="#catalogo">Ver Catálogo</a></div>${catalogTable}</section>
  <p class="analytics-method">**Cómo se calcula:** se analizan pedidos guardados (no cotizaciones), excluyendo cancelados. La facturación es bruta y la utilidad estimada descuenta IVA registrado, costo de fabricación y empaques registrados. No se prorratean gastos generales, mermas, impuestos adicionales ni descuentos no detallados. Los pedidos multiproducto se separan por artículo. Los pedidos sin costos históricos completos muestran «Sin datos» en esos indicadores. ${totals.skippedOrders?'No se pudieron desglosar '+totals.skippedOrders+' pedidos antiguos.':''}</p>
 </section>`;
}
