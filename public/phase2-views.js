import {suggestReplenishment,forecastCash13Weeks,isoDay,productionReviewQueues} from './phase2-operations.js';
const N=x=>Number.isFinite(Number(x))?Number(x):0;
const num=x=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:2}).format(N(x));
const todayChile=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const day=value=>{const s=isoDay(value);return s?s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'—'};
const options=(values,selected)=>values.map(v=>'<option value="'+v+'" '+(Number(selected)===v?'selected':'')+'>'+v+(v<=100&&values.length===7?'%':' días')+'</option>').join('');

export function productionTrackingMarkup(state,{esc,clp},{open=false,historyOpen=false}={}){
 if(state.dataBackend!=='postgres')return '';
 const {pending,history}=productionReviewQueues(state.productionTracking||[]);
 const byRow=new Map((state.sales||[]).map(order=>[Number(order.row),order]));
 const card=(t,isHistorical)=>{
  const order=byRow.get(t.orderRow);
  const versions=[...new Set((order?.recipeSnapshots||[]).map(x=>x.version).filter(Boolean))];
  const version=versions.length?'Receta '+versions.map(x=>'v'+x).join(', '):'Receta histórica sin versión';
  const sessions=t.observations||[];
  const confirmedFromSlicer=t.review.completed&&sessions.length===1&&sessions[0].source==='slicer-confirmed';
  const canConfirm=!isHistorical&&!sessions.length&&t.estimatedHours>0&&t.estimatedGrams>0;
  const statusLabel=t.review.completed?(confirmedFromSlicer?'✓ Según ficha':'✓ Coincide con ficha'):
   t.review.stalePlan?'Ficha modificada · revisar':sessions.length?'Revisión pendiente':'Sin confirmar';
  return '<div class="phase2-ticket">'+
   '<div class="phase2-ticket-main"><strong>Pedido #'+(t.orderRow-5)+' · '+esc(t.product||'Producto')+'</strong>'+
   '<small>'+esc(t.client||'')+' · '+esc(t.status||'')+' · '+esc(version)+'</small></div>'+
   '<div class="phase2-ticket-metrics">'+
   '<span>Tiempo: <b>'+(sessions.length?num(t.actualHours)+' h':'Pendiente')+'</b> · '+(t.estimatedHours?num(t.estimatedHours)+' h previstos':'sin referencia')+'</span>'+
   '<span>Filamento: <b>'+(sessions.length?num(t.actualGrams)+' g':'Pendiente')+'</b> · '+(t.estimatedGrams?num(t.estimatedGrams)+' g previstos':'sin referencia')+'</span>'+
   '<span>Fallas: <b>'+(sessions.length?num(t.failedUnits):'Sin registrar')+'</b></span>'+
   '<span>Estado: <b>'+esc(statusLabel)+'</b></span>'+
   '<span>Costo real: <b>'+(t.actualCost===null?'No medido':clp(t.actualCost))+'</b></span></div>'+
   '<div class="phase2-ticket-buttons">'+
    '<button class="button small light" type="button" data-action="production-work-order" data-row="'+t.orderRow+'">Ficha técnica</button>'+
    (canConfirm?'<button class="button small primary phase2-confirm-plan" type="button" data-action="production-confirm-plan" data-row="'+t.orderRow+'" aria-label="Confirmar pedido #'+(t.orderRow-5)+' según ficha">✓ Según ficha</button>':
      t.review.completed?'<span class="phase2-confirmed">✓ Registrado</span>':'')+
    (!isHistorical?'<button class="button small light" type="button" data-action="production-observation" data-row="'+t.orderRow+'">'+
      (sessions.length?'Agregar registro':'Registrar diferencia')+'</button>':
      '<button class="button small light" type="button" data-action="production-observation" data-row="'+t.orderRow+'">Ver historial</button>')+
    '</div></div>';
 };
 const pendingRows=pending.map(t=>card(t,false)).join('');
 const historyRows=history.slice(0,30).map(t=>card(t,true)).join('');
 return '<details class="card panel-pad phase2-panel phase2-tracking" data-production-tracking'+(open?' open':'')+
  ' aria-label="Seguimiento de fabricación">'+
  '<summary class="phase2-tracking-summary"><span class="phase2-tracking-heading">'+
    '<strong>Seguimiento de fabricación</strong>'+
    '<small>Revisar horas, gramos y fallas cuando sea necesario</small></span>'+
    '<span class="phase2-tag" data-tracking-pending-count>'+
      (pending.length?pending.length+' '+(pending.length===1?'pendiente':'pendientes'):'Todo al día')+
    '</span><span class="phase2-tracking-chevron" aria-hidden="true"></span></summary>'+
  '<div class="phase2-tracking-content">'+
    '<p class="subtle-note">Si el tiempo y el filamento coinciden con Creality Print, pulsa «✓ Según ficha». Al confirmarlo, el pedido sale de los pendientes. Los registros se conservan en el historial.</p>'+
    (pendingRows?'<div class="phase2-ticket-list" data-tracking-pending-list>'+pendingRows+'</div>':
     '<p class="phase2-empty" data-tracking-empty>No hay trabajos pendientes de seguimiento.</p>')+
    (history.length?'<details class="phase2-tracking-history" data-production-history'+(historyOpen?' open':'')+'>'+
      '<summary>Historial de fabricación · '+history.length+' '+(history.length===1?'pedido':'pedidos')+
      '<span aria-hidden="true" class="phase2-tracking-chevron"></span></summary>'+
      '<p class="subtle-note">Estos registros ya no ocupan la lista de pendientes; siguen disponibles para consultar o corregir.</p>'+
      '<div class="phase2-ticket-list">'+historyRows+'</div>'+
      (history.length>30?'<p class="subtle-note">Mostrando los primeros 30 registros. Los demás permanecen guardados en la base de datos.</p>':'')+
     '</details>':'')+
    '<p class="subtle-note">Una confirmación no descuenta stock nuevamente. Para registrar material desperdiciado utiliza Filamentos → Registrar pérdida.</p>'+
  '</div></details>';
}
export function productionObservationModal(state,context,{esc,clp}){
 const row=Number(context.row),order=(state.sales||[]).find(x=>Number(x.row)===row);
 const ticket=(state.productionTracking||[]).find(x=>x.orderRow===row);
 if(!order||!ticket)return {title:'Pedido no encontrado',form:'<p>Actualiza producción y vuelve a intentarlo.</p>'};
 const previous=(ticket.observations||[]).slice(-5).reverse().map(x=>
  '<p>'+day(x.date)+' · '+num(x.actualHours)+' h · '+num(x.actualGrams)+' g · '+num(x.failedUnits)+' fallas'+
  (x.actualCost===null?' · costo sin registrar':' · '+clp(x.actualCost))+'</p>').join('');
 return {title:'Fabricación · Pedido #'+(row-5),
  hint:'Registro de observaciones. No altera consumos, inventario ni pagos.',
  form:'<div class="phase2-reference full"><strong>'+esc(order.product||'')+'</strong><span>'+esc(order.client||'')+
   ' · '+num(order.quantity)+' un.</span><small>Estimado: '+num(ticket.estimatedHours)+' h · '+num(ticket.estimatedGrams)+
   ' g · '+(ticket.estimatedCost===null?'Costo no disponible':clp(ticket.estimatedCost))+'</small></div>'+
   '<label class="field"><span>Fecha del trabajo</span><input type="date" name="date" value="'+todayChile()+'" required></label>'+
   '<label class="field"><span>Horas reales (esta sesión)</span><input type="number" name="actualHours" min="0" max="10000" step="0.01" value="0" required></label>'+
   '<label class="field"><span>Gramos usados (esta sesión)</span><input type="number" name="actualGrams" min="0" max="1000000" step="0.01" value="0" required></label>'+
   '<label class="field"><span>Unidades fallidas</span><input type="number" name="failedUnits" min="0" max="10000" step="1" value="0" required></label>'+
   '<label class="field full"><span>Costo real medido ($, opcional)</span><input type="number" name="actualCost" min="0" step="0.01" placeholder="Dejar vacío si aún no se conoce"><small class="subtle-note">No completes el costo con una cifra estimada.</small></label>'+
   '<label class="field full"><span>Observación</span><textarea name="note" maxlength="300" placeholder="Ej. reimpresión por adhesión"></textarea></label>'+
   (previous?'<section class="phase2-previous full"><strong>Registros recientes</strong>'+previous+'</section>':'')+
   '<div class="form-foot"><button class="button" type="button" data-modal-close>Cancelar</button><button class="button primary" type="submit">Guardar fabricación</button></div><div class="form-error" id="modalError"></div>'};
}
export function replenishmentMarkup(state,{esc},{leadDays=14,coverDays=30}={}){
 if(state.dataBackend!=='postgres')return '';
 const rows=suggestReplenishment(state,{today:todayChile(),leadDays,coverDays});
 const rendered=rows.slice(0,20).map(x=>
  '<tr><td><strong>'+esc(x.name)+'</strong><small>'+esc(x.type)+'</small></td>'+
  '<td>'+num(x.available)+' '+esc(x.unit)+'</td>'+
  '<td>'+(x.consumed?num(x.daily)+' '+esc(x.unit):'Sin historial')+'</td>'+
  '<td><strong>'+num(x.suggested)+' '+esc(x.unit)+'</strong></td>'+
  '<td>'+(x.daysLeft===null?'Sin referencia':x.daysLeft+' días')+'</td></tr>').join('');
 return '<section class="card panel-pad phase2-panel" aria-label="Sugerencias de reposición">'+
  '<div class="section-head"><div><h2>Reposición inteligente</h2>'+
  '<p class="subtle-note">Recomendaciones de compra; no crean compras ni cambian el stock.</p></div></div>'+
  '<div class="phase2-controls">'+
  '<label>Plazo del proveedor <select data-replenishment="leadDays">'+options([7,14,21,30,45,60],leadDays)+'</select></label>'+
  '<label>Cobertura deseada <select data-replenishment="coverDays">'+options([7,14,30,45,60],coverDays)+'</select></label></div>'+
  (rendered?'<div class="table-wrap"><table class="data-table phase2-table"><thead><tr>'+
   '<th>Material</th><th>Disponible</th><th>Consumo diario</th><th>Comprar sugerido</th><th>Cobertura</th>'+
   '</tr></thead><tbody>'+rendered+'</tbody></table></div>':
   '<p class="phase2-empty">No se proyectan faltantes con los parámetros actuales.</p>')+
  '<p class="subtle-note">Consumo estimado desde pedidos entregados en 60 días, agrupados por fecha del pedido, no por fecha real de fabricación. El stock disponible ya contempla reservas. Sin historial, solo se sugiere reponer si cae bajo el mínimo.</p></section>';
}
export function cashflowMarkup(state,{esc,clp},{openingCash=0,weeklyOutflow=0,collectionRate=70}={}){
 if(state.dataBackend!=='postgres')return '<section class="card panel-pad"><h2>Proyección de caja</h2><p>Disponible con PostgreSQL.</p></section>';
 const data=forecastCash13Weeks(state,{today:todayChile(),openingCash,weeklyOutflow,collectionRate});
 const w=data.weeks.map(x=>'<tr><td><strong>'+x.week+'</strong><small>'+day(x.from)+' – '+day(x.to)+'</small></td>'+
  '<td>'+clp(x.receivables)+'</td><td>'+clp(x.inflow)+'</td>'+
  '<td>'+clp(x.outflow)+'</td><td><strong>'+clp(x.balance)+'</strong></td></tr>').join('');
 return '<div class="phase2-cash">'+
  '<div class="page-head"><div><div class="kicker">ImpresionArt3D / Finanzas</div><h1>Proyección de caja · 13 semanas</h1>'+
  '<p class="page-subtitle">Escenario de liquidez. No es un saldo bancario ni una estimación tributaria.</p></div></div>'+
  '<section class="card panel-pad phase2-panel"><div class="section-head"><div><h2>Supuestos de caja</h2>'+
  '<p class="subtle-note">Estos parámetros no modifican movimientos financieros.</p></div></div>'+
  '<div class="phase2-controls">'+
  '<label>Dinero disponible hoy ($)<input data-cash-scenario="openingCash" type="number" step="1" value="'+N(openingCash)+'"></label>'+
  '<label>Salidas previstas por semana ($)<input data-cash-scenario="weeklyOutflow" type="number" min="0" step="1" value="'+N(weeklyOutflow)+'"></label>'+
  '<label>Porcentaje supuesto de cobro<select data-cash-scenario="collectionRate">'+options([0,25,50,70,80,90,100],collectionRate)+'</select></label></div>'+
  '<div class="phase2-kpis">'+
   '<div><span>Saldo final simulado</span><strong>'+clp(data.projectedEnd)+'</strong></div>'+
   '<div><span>Por cobrar con fecha futura</span><strong>'+clp(data.knownReceivables)+'</strong></div>'+
   '<div><span>Vencidos no proyectados</span><strong>'+clp(data.overdueReceivables)+'</strong></div>'+
   '<div><span>Sin fecha o fuera del horizonte</span><strong>'+clp(data.undatedReceivables)+'</strong></div></div>'+
  '<div class="table-wrap"><table class="data-table phase2-table"><thead><tr>'+
  '<th>Semana</th><th>Por cobrar</th><th>Cobro simulado</th><th>Salidas supuestas</th><th>Saldo simulado</th>'+
  '</tr></thead><tbody>'+w+'</tbody></table></div>'+
  '<p class="phase2-notice">'+esc(data.notice)+'</p>'+
  '<p class="subtle-note">Se usa la fecha de entrega como supuesto de cobro, no como garantía. Se excluyen cobros recibidos. Sin calendario confiable no se proyectan cuotas, impuestos ni compras futuras.</p>'+
  '</section></div>';
}

/** Ficha técnica del pedido. La versión histórica se consulta sin modificarla. */
export function productionWorkOrderModal(state,context,{esc,clp}){
 const row=Number(context.row);
 const order=(state.sales||[]).find(x=>Number(x.row)===row);
 if(!order)return {title:'Pedido no encontrado',form:'<p>Actualiza Producción y vuelve a intentarlo.</p>'};
 const snapshots=order.recipeSnapshots||[];
 const lines=Array.isArray(order.items)&&order.items.length?order.items:[order];
 const materials=state.packaging?.items||[];
 const detail=lines.map((line,index)=>{
  const snapshot=snapshots[index];
  const recipe=snapshot?.recipe;
  const current=(state.products||[]).find(x=>x.code===line.code);
  const reference=recipe||current||{};
  const historical=!!recipe;
  const colors=snapshot?.chosenColors||line.colors||[];
  const fixed=(recipe?.fixedSupplies||[]).map(m=>{
   const material=materials.find(x=>x.code===m.code);
   return '<li>'+esc(material?.name||m.code)+' · '+num(m.quantityPerUnit)+' por unidad</li>';
  }).join('');
  const packaging=recipe?.defaultPackaging;
  const bag=materials.find(x=>x.code===packaging?.code);
  const name=String(line.product||current?.name||line.code||'Producto');
  const personalization=(line.personalization||[]).map(x=>
   '<li>'+esc(x.label)+': <strong>'+esc(x.value)+'</strong></li>').join('');
  return '<section class="phase2-wo-line"><h3>'+esc(name)+'</h3><p>'+
   esc(line.code||'')+' · '+num(line.quantity)+' unidades · '+
   (historical?'Versión física '+snapshot.version:'Receta actual usada solo como referencia')+'</p>'+
   '<div class="phase2-wo-grid"><div><strong>Colores del pedido</strong><ul>'+
   (colors.length?colors.map(c=>'<li>'+esc(c.color||'')+' · '+num(c.grams)+' g en total</li>').join(''):'<li>Consultar pedido</li>')+
   '</ul></div><div><strong>Configuración de fabricación</strong><ul>'+
   '<li>Tiempo de receta: '+num(reference.hours||0)+' h por unidad</li>'+
   '<li>Empaque: '+(packaging?esc(bag?.name||packaging.code)+' · '+num(packaging.quantityPerUnit)+' por unidad':'sin empaque en la receta')+'</li>'+
   '</ul></div></div>'+
   (fixed?'<div><strong>Insumos fijos</strong><ul>'+fixed+'</ul></div>':'')+
   (personalization?'<div><strong>Personalización</strong><ul>'+personalization+'</ul></div>':'')+
   (!historical?'<p class="phase2-notice">Pedido antiguo: no existe una versión física congelada. No asumir que la receta actual es la utilizada en la fabricación.</p>':'')+
   '</section>';
 }).join('');
 return {title:'Orden de fabricación · Pedido #'+(row-5),
  hint:'Ficha interna para preparar y revisar la fabricación. No modifica los registros del pedido.',
  form:'<section class="phase2-work-order full" id="phase2PrintArea">'+
   '<div class="phase2-wo-header"><strong>ImpresionArt3D · Taller</strong>'+
   '<span>Pedido #'+(row-5)+' · '+esc(order.client||'')+'</span>'+
   '<span>Entrega: '+esc(order.delivery||'Sin fecha comprometida')+'</span></div>'+
   detail+
   '<p class="subtle-note">Antes de imprimir, confirma el perfil de Creality Print, adhesión, boquilla y disponibilidad real del material. Estos parámetros todavía no están vinculados a una máquina específica.</p>'+
   '</section><div class="form-foot"><button class="button light" type="button" data-modal-close>Cerrar</button>'+
   '<button class="button primary" type="button" id="printWorkOrder">Imprimir ficha</button></div>'};
}
