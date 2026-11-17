import {buildCfoInsights,simulateProduct,optimizeMix} from './cfo-analytics.js';
const fmtNum=x=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:1}).format(Number(x)||0);
const perc=x=>x===null||!Number.isFinite(x)?'Sin datos':new Intl.NumberFormat('es-CL',{style:'percent',maximumFractionDigits:1}).format(x);
const val=(v,clp)=>v===null?'Sin datos':clp(v);
const safe=x=>String(x||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option=(items,selected)=>items.map(([key,label])=>`<option value="${safe(key)}" ${selected===key?'selected':''}>${safe(label)}</option>`).join('');
const title=(name,sub)=>`<div class="analytics-heading"><div><h2>${name}</h2><p>${sub}</p></div></div>`;
const metric=(label,value,detail)=>`<div class="card analytics-kpi"><span>${label}</span><strong>${value}</strong><small>${detail}</small></div>`;
export function cfoAnalyticsMarkup(state,filters,scenario={},ops=[],{clp,esc=safe}={}){
 const model=buildCfoInsights(state,filters,ops);
 if(model.error)return `<section class="card analytics-section"><p>${esc(model.error)}</p></section>`;
 const {products,quadrants,pareto,months,quotes,topHour,topGram,operations,recommendations}=model;
 const display=rows=>rows.map((x,i)=>`<tr><td>${i+1}. <strong>${esc(x.name)}</strong></td>
  <td>${fmtNum(x.units)} un.</td><td>${val(x.profit,clp)}</td>
  <td>${val(x.contributionHour,clp)}</td><td>${x.contributionGram===null?'Sin datos':clp(x.contributionGram)+'/g'}</td>
 </tr>`).join('');
 const basis=state.products?.filter(p=>p.active!==false&&!p.isBase&&p.hours>0&&p.unitCost!==null&&!p.costIncomplete)||[];
 const chosen=basis.find(p=>p.code===scenario.code)||basis[0];
 const estimates=chosen?simulateProduct({price:scenario.price??chosen.price,unitCost:scenario.unitCost??chosen.unitCost,
  hours:scenario.hours??chosen.hours,monthlyUnits:scenario.monthlyUnits??20,
  priceChangePct:scenario.priceChangePct??0,volumeChangePct:scenario.volumeChangePct??0,
  failRatePct:scenario.failRatePct??0,laborPerUnit:scenario.laborPerUnit??0,
  capacityHours:scenario.capacityHours??160}):null;
 const mix=optimizeMix(products.filter(x=>x.contributionHour!==null).map(x=>({
  code:x.code,name:x.name,hours:x.printHours/x.units,contribution:x.profit/x.units,
  demand:(x.units||0)*(Number(scenario.mixDemandMultiplier)||1)
 })),Number(scenario.capacityHours??160));
 const stage=(key,label,sub)=>`<div class="cfo-quadrant cfo-q-${key}">
  <div><strong>${label}</strong><span>${quadrants[key].length} productos</span></div>
  <p>${sub}</p><ul>${quadrants[key].slice(0,5).map(x=>`<li>${esc(x.name)} <small>${clp(x.contributionHour)}/h</small></li>`).join('')||'<li>Sin productos medibles</li>'}</ul>
 </div>`;
 const lineGraph=months.map(m=>`<div class="cfo-trend-row"><span>${esc(m.month)}</span><div class="analytics-bar-track"><span style="width:${Math.round(m.revenue/Math.max(1,...months.map(x=>x.revenue))*100)}%"></span></div><strong>${clp(m.revenue)}</strong><small>${m.orders} pedidos</small></div>`).join('');
 const fields=[
  ['priceChangePct','Variación de precio (%)',scenario.priceChangePct??0,-90,200,1],
  ['volumeChangePct','Cambio de demanda supuesto (%)',scenario.volumeChangePct??0,-100,500,5],
  ['failRatePct','Fallas futuras supuestas (%)',scenario.failRatePct??0,0,90,1],
  ['laborPerUnit','Mano de obra por unidad ($)',scenario.laborPerUnit??0,0,1000000,100],
  ['capacityHours','Horas disponibles al mes',scenario.capacityHours??160,1,744,1],
  ['monthlyUnits','Demanda mensual prevista (un.)',scenario.monthlyUnits??20,0,100000,1]
 ];
 const inputs=fields.map(([id,label,value,min,max,step])=>`<label class="analytics-field"><span>${label}</span><input type="number" data-cfo-scenario="${id}" value="${esc(String(value))}" min="${min}" max="${max}" step="${step}"></label>`).join('');
 const optProducts=basis.map(p=>[p.code,p.name+' · '+clp(p.price)+' · '+p.hours+' h']);
 const candidates=quotes.byCode.slice(0,8).map(q=>`<tr><td>${esc(q.name)}</td><td>${q.total}</td><td>${q.sent}</td><td>${q.accepted}</td><td>${perc(q.acceptanceRate)}</td></tr>`).join('');
 const opsRows=operations.slice(0,25).map(op=>`<tr><td>${esc(op.date)}</td><td>${esc(state.products.find(x=>x.code===op.code)?.name||op.code)}</td><td>${fmtNum(op.quantity)}</td><td>${fmtNum(op.actualHours)} h</td><td>${fmtNum(op.failedUnits)}</td><td>${fmtNum(op.wasteGrams)} g</td><td>${clp(op.laborCost)}</td><td><button type="button" class="button small light" data-action="cfo-operation-edit" data-id="${esc(op.id)}">Editar</button></td></tr>`).join('');
 const warnings=model.warnings.map(w=>`<li>${esc(w)}</li>`).join('');
 return `<div class="cfo-dashboard">
 <section class="card analytics-section cfo-intro">${title('Centro de decisiones CFO','Rentabilidad industrial, cuello de botella, demanda y capacidad. Datos observados separados de simulaciones.') }
 <div class="analytics-metrics">
  ${metric('Productos con contribución/hora',fmtNum(topHour.length),'Ranking basado en horas y costos disponibles')}
  ${metric('Estrellas detectadas',fmtNum(quadrants.star.length),'Alta demanda y alta contribución/hora')}
  ${metric('80% de utilidad positiva',pareto.length?fmtNum(model.share80)+' productos':'Sin datos','Pareto del beneficio histórico estimado')}
  ${metric('Cotizaciones aceptadas',quotes.acceptanceRate===null?'Sin datos':perc(quotes.acceptanceRate),quotes.accepted+' de '+quotes.sent+' propuestas con resultado registrado')}
 </div></section>
 <section class="card analytics-section">
 ${title('1. Productos estrella: demanda × contribución por hora','Usa la mediana de tus ventas y de tu contribución/hora para distinguir oportunidades y productos que consumen capacidad.')}
 <div class="cfo-quadrants">
 ${stage('star','Estrellas','Alta demanda + alto retorno/hora · producir y promocionar')}
 ${stage('opportunity','Oportunidades','Baja demanda + alto retorno/hora · mejorar visibilidad')}
 ${stage('busy','Populares exigentes','Alta demanda + bajo retorno/hora · mejorar precio/tiempo')}
 ${stage('review','Revisar','Baja demanda + bajo retorno/hora · rediseñar o descatalogar')}
 </div>
 ${quadrants.unknown.length?`<p class="analytics-notice">Sin clasificar por falta de horas/costos: ${quadrants.unknown.map(x=>esc(x.name)).join(', ')}</p>`:''}
 </section>
 <section class="card analytics-section">
 ${title('2. Ranking industrial: por hora, por gramo y por unidad','Contribución neta estimada, con el tiempo de impresión registrado en el pedido.')}
 <div class="analytics-table-wrap"><table class="data-table analytics-table"><thead><tr><th>Producto</th><th>Unidades</th><th>Utilidad</th><th>Por hora</th><th>Por gramo</th></tr></thead>
 <tbody>${display(topHour.length?topHour:products.slice(0,10))}</tbody></table></div>
 <p class="subtle-note">Los rankings por hora y gramo solo aparecen cuando hay datos suficientes. No equivalen a utilidad neta contable.</p>
 </section>
 <section class="card analytics-section">
 ${title('3. Pareto de rentabilidad: ¿quién concentra la ganancia?','Utilidad positiva acumulada; los productos con pérdida se analizan aparte.')}
 ${pareto.length?`<div class="cfo-pareto">${pareto.slice(0,15).map(x=>`<div class="cfo-pareto-row"><span>${esc(x.name)}</span>
 <div class="analytics-bar-track"><span style="width:${Math.round(x.cumulative*100)}%"></span></div>
 <strong>${perc(x.cumulative)}</strong><small>${clp(x.profit)}</small></div>`).join('')}</div>`: '<p class="analytics-empty">Sin rentabilidades históricas positivas suficientes.</p>'}
 <p class="subtle-note">El 80% de la utilidad positiva corresponde a ${model.share80} de ${model.positiveProducts} productos rentables.</p>
 </section>
 <section class="card analytics-section">
 ${title('4. Simulador de precios, demanda y fallas','Escenarios hipotéticos: NO cambia los precios de Catálogo ni los datos de pedidos.')}
 ${chosen?`<div class="analytics-filterbar cfo-controls"><label class="analytics-field"><span>Producto a simular</span><select data-cfo-scenario="code">${option(optProducts,scenario.code||chosen.code)}</select></label>
 ${inputs}</div>
 <div class="analytics-metrics">
  ${metric('Contribución por venta prevista',clp(estimates.contributionPerUnit),'Precio menos materiales, mano de obra y fallas supuestas')}
  ${metric('Contribución por hora',val(estimates.perHour,clp),'Si el tiempo es válido')}
  ${metric('Contribución mensual posible',clp(estimates.monthlyContribution),'Limitada por capacidad de impresora')}
  ${metric('Variación frente al caso base',clp(estimates.delta),'Caso base sin cambios ni fallas')}
 </div>
 <div class="cfo-simulation-info">${estimates.feasible?'Capacidad suficiente según el escenario.':'La demanda simulada supera las horas disponibles; mostramos las unidades que caben.'} Demanda prevista: <strong>${estimates.units}</strong> · Unidades factibles: <strong>${estimates.feasibleUnits}</strong> · Horas requeridas: <strong>${fmtNum(estimates.hoursRequired)}</strong>.</div>
 <button class="button small light" data-action="cfo-reset-simulation" type="button">Restablecer simulación</button>`:
 '<p class="analytics-empty">Configura costos y horas de impresión en el Catálogo para simular.</p>'}
 </section>
 <section class="card analytics-section">
 ${title('5. Planificador de capacidad y mezcla de productos','Priorización orientativa por contribución/hora, limitada por la demanda observada en el período.')}
 ${mix.plan.length?`<div class="analytics-table-wrap"><table class="data-table analytics-table"><thead><tr><th>Producto</th><th>Unidades sugeridas</th><th>Horas asignadas</th><th>Contribución</th></tr></thead>
 <tbody>${mix.plan.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.units}</td><td>${fmtNum(x.hours)} h</td><td>${clp(x.contribution)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="analytics-empty">No se puede planificar todavía: faltan datos de horas, costos o demanda.</p>'}
 <p class="cfo-simulation-info">Horas asignadas: <strong>${fmtNum(mix.usedHours)}</strong> · Sin usar: <strong>${fmtNum(mix.unusedHours)}</strong> · Contribución indicativa: <strong>${clp(mix.contribution)}</strong>.</p>
 <p class="subtle-note">${mix.assumption}</p>
 </section>
 <section class="card analytics-section">
 ${title('6. Tendencias y estacionalidad de ventas','Ingresos brutos por mes, útiles para comparar campañas navideñas y períodos del año.')}
 ${months.length?`<div class="cfo-trends">${lineGraph}</div>`:'<p class="analytics-empty">Aún no hay ventas con fecha válida.</p>'}
 </section>
 <section class="card analytics-section">
 ${title('7. Conversión de cotizaciones','Mide las propuestas enviadas que terminaron en pedidos aceptados. Los borradores no se incluyen en la tasa.')}
 <div class="analytics-metrics">
 ${metric('Propuestas registradas',fmtNum(quotes.total),'Incluye borradores')}
 ${metric('Enviadas o resueltas',fmtNum(quotes.sent),'Enviadas, aceptadas y rechazadas')}
 ${metric('Aceptadas',fmtNum(quotes.accepted),'Vinculadas a pedidos registrados')}
 ${metric('Conversión registrada',perc(quotes.acceptanceRate),'Aceptadas / enviadas o resueltas')}
 </div>
 ${quotes.byCode.length?`<div class="analytics-table-wrap"><table class="data-table analytics-table"><thead><tr><th>Producto</th><th>Propuestas</th><th>Contactadas</th><th>Aceptadas</th><th>Tasa</th></tr></thead><tbody>${candidates}</tbody></table></div>`:'<p class="analytics-empty">Registra cotizaciones y su estado para medir conversiones.</p>'}
 </section>
 <section class="card analytics-section">
 ${title('8. Datos reales del taller: fallas, tiempos, merma y mano de obra','Anota observaciones de producción sin alterar el stock ni recalcular pedidos históricos.')}
 <div class="quick-row"><button type="button" class="button primary" data-action="cfo-operation-new">+ Registrar observación</button>
 <span class="subtle-note">${ops.length} registros · ${state.dataBackend==='postgres'?'Guardados en PostgreSQL':'Almacenamiento solo en este navegador'}</span></div>
 ${state.dataBackend!=='postgres'?'<p class="analytics-notice">En Google Sheets, estas observaciones se guardan solo en este navegador; no están sincronizadas ni respaldadas por la base de datos.</p>':''}
 ${opsRows?`<div class="analytics-table-wrap"><table class="data-table analytics-table"><thead><tr><th>Fecha</th><th>Producto</th><th>Unidades</th><th>Horas reales</th><th>Fallidas</th><th>Merma</th><th>Mano de obra</th><th></th></tr></thead><tbody>${opsRows}</tbody></table></div>`:'<p class="analytics-empty">Aún no hay observaciones reales. Registrarlas mejorará los indicadores.</p>'}
 </section>
 <section class="card analytics-section">
 ${title('9. Desvíos de producción y valor de los extras','Compara tiempos reales contra recetas de impresión y revisa cuánto representan los extras opcionales registrados.')}
 <div class="analytics-table-wrap"><table class="data-table analytics-table"><thead><tr><th>Producto</th><th>Horas previstas / un.</th><th>Horas reales / un.</th><th>Desvío</th><th>Tasa de fallas</th><th>Merma observada</th><th>Mano de obra observada</th><th>Ingresos extras registrados</th></tr></thead><tbody>
 ${products.map(p=>`<tr><td>${esc(p.name)}</td><td>${p.estimatedHoursPerUnit===null?'Sin datos':fmtNum(p.estimatedHoursPerUnit)+' h'}</td>
 <td>${p.actualHoursPerUnit===null?'Sin datos':fmtNum(p.actualHoursPerUnit)+' h'}</td>
 <td class="${p.timeVariance!==null&&p.timeVariance>.15?'analytics-negative':''}">${perc(p.timeVariance)}</td>
 <td>${perc(p.failureRate)}</td><td>${p.registeredWasteGrams===null?'Sin datos':fmtNum(p.registeredWasteGrams)+' g'}</td>
 <td>${p.registeredLaborCost===null?'Sin datos':clp(p.registeredLaborCost)}</td>
 <td>${clp(p.personalizationRevenue)}</td></tr>`).join('')}
 </tbody></table></div>
 <p class="subtle-note">Los ingresos de extras se obtienen de los pedidos, si se guardó el detalle del adicional. Las horas, fallas, desperdicio y mano de obra proceden de tus observaciones manuales y no descuentan nuevamente inventario ni se suman a costos históricos. Un desvío positivo indica que demoró más que lo previsto.</p>
 </section>
 <section class="card analytics-section">
 ${title('10. Recomendaciones para decidir','Sugerencias fundamentadas en patrones observados; no cambian precios ni producción por sí solas.')}
 ${recommendations.length?`<div class="cfo-recommendations">${recommendations.map(x=>`<div class="cfo-recommendation"><strong>${esc(x.title)}</strong><p>${esc(x.description)}</p></div>`).join('')}</div>`:'<p class="analytics-empty">Registra más pedidos y tiempos para generar recomendaciones.</p>'}
 <ul class="analytics-method">${warningsMarkup(model.warnings)}</ul>
 </section></div>`;
}
const warningsMarkup=items=>items.map(s=>`<li>${safe(s)}</li>`).join('');
export function cfoOperationModal(state,entry=null){
 const esc=safe,products=(state.products||[]).filter(p=>p.code&&!p.isBase&&p.active!==false);
 return {title:entry?'Editar observación de producción':'Registrar observación de producción',
  hint:'Para registrar la realidad del taller, sin alterar las existencias ni los pedidos.',
  form:`<div class="form-grid">
  <label class="field"><span>Producto</span><select required name="code">${option(products.map(p=>[p.code,p.name]),entry?.code)}</select></label>
  <label class="field"><span>Fecha</span><input required type="date" name="date" value="${esc(entry?.date||new Date().toISOString().slice(0,10))}"></label>
  <label class="field"><span>Unidades producidas</span><input type="number" min="1" step="1" required name="quantity" value="${entry?.quantity||1}"></label>
  <label class="field"><span>Horas reales de impresión (total)</span><input type="number" min="0" step="0.01" required name="actualHours" value="${entry?.actualHours??0}"></label>
  <label class="field"><span>Unidades fallidas</span><input type="number" min="0" step="1" required name="failedUnits" value="${entry?.failedUnits??0}"></label>
  <label class="field"><span>Gramos desperdiciados</span><input type="number" min="0" step="0.1" required name="wasteGrams" value="${entry?.wasteGrams??0}"></label>
  <label class="field"><span>Costo de mano de obra total ($)</span><input type="number" min="0" step="1" required name="laborCost" value="${entry?.laborCost??0}"></label>
  <label class="field full"><span>Notas</span><textarea name="note" maxlength="250">${esc(entry?.note||'')}</textarea></label>
  <div class="form-foot full"><button class="button primary" type="submit">Guardar observación</button></div></div>`};
}
