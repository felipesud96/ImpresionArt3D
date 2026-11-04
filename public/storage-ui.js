// UI de transición controlada a PostgreSQL y tarifas eléctricas actualizables.
const integer=n=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:2}).format(Number(n)||0);
export function renderStorageSettings(state,{esc,icon}){
 if(state.mode==='demo')return '';
 if(state.dataBackend!=='postgres')return `<section class="card panel-pad section-space">
  <div class="section-head"><h2>Migración a base de datos</h2></div>
  <p class="subtle-note">El asistente copia productos, pedidos, variantes, empaques, saldos y movimientos a PostgreSQL; no borra tu planilla. Primero debes crear la tabla pive_state y configurar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Render.</p>
  <div class="quick-row">
   <button class="button primary" id="prepareStorageMigration">${icon('package')} Copiar datos a PostgreSQL</button>
   <button class="button" id="auditStorageMigration">${icon('check')} Comparar datos</button>
  </div>
  <p class="subtle-note">No cambia automáticamente de base. Solo cambiar DATA_BACKEND a postgres después de comprobar la auditoría y hacer un respaldo.</p>
  <div id="storageFeedback" class="subtle-note" role="status" aria-live="polite"></div>
 </section>`;
 const watts=state.energy?.averageWatts;
 const tariffs=[...(state.energy?.tariffs||[])].sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom));
 const actual=tariffs.filter(t=>Date.parse(t.effectiveFrom)<=Date.now()).at(-1);
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
 return `<section class="card panel-pad section-space">
  <div class="section-head"><h2>Electricidad de impresión</h2></div>
  <p class="subtle-note">El costo considera la potencia promedio de la Ender-3 V3 KE y usa automáticamente las horas de cada producto. Los pedidos confirmados conservan su costo histórico.</p>
  <form id="storageWattsForm" class="quick-row" style="align-items:end">
   <label class="field" style="flex:1"><span>Potencia promedio (W)</span>
    <input name="averageWatts" inputmode="decimal" type="number" min="1" max="2000" step="0.1" value="${esc(watts??'')}" required placeholder="Ej. 150"></label>
   <button class="button primary" type="submit">Guardar potencia</button>
  </form>
  <div class="settings-note section-space"><strong>Tarifa actual:</strong> ${actual?'$'+integer(actual.clpPerKwh)+' / kWh':'Todavía sin configurar'}</div>
  <form id="storageTariffForm" class="form-grid section-space">
   <label class="field"><span>Precio de luz (CLP/kWh)</span><input type="number" name="clpPerKwh" min="0.01" step="0.01" placeholder="Según tu boleta" required></label>
   <label class="field"><span>Vigente desde</span><input type="date" name="effectiveFrom" value="${today}" required></label>
   <label class="field full"><span>Nota opcional</span><input name="note" type="text" maxlength="140" placeholder="Ej. alza de tarifa de noviembre"></label>
   <button type="submit" class="button primary">Registrar nueva tarifa</button>
  </form>
  <div class="subtle-note">Historial: ${tariffs.length?tariffs.map(t=>`${esc(t.effectiveFrom.slice(0,10))}: $${integer(t.clpPerKwh)}/kWh`).join(' · '):'Aún no hay tarifas registradas.'}</div>
  <div id="storageFeedback" class="subtle-note" role="status" aria-live="polite"></div>
 </section>`;
}
export function bindStorageSettings({api,load,toast}){
 const feedback=(message,error=false)=>{const el=document.querySelector('#storageFeedback');if(el){el.textContent=message;el.style.color=error?'#b54747':'';}if(error)toast(message,true)};
 const act=async(fn)=>{try{await fn()}catch(e){feedback(e.message,true)}};
 document.querySelector('#prepareStorageMigration')?.addEventListener('click',()=>act(async()=>{
  if(!confirm('¿Copiar el estado actual a PostgreSQL para validarlo? La planilla no será borrada ni desconectada.'))return;
  const x=await api('/api/storage/migrate',{method:'POST',data:{}});
  feedback('Copia inicial realizada. '+x.source.products+' productos, '+x.source.orders+' pedidos. Ejecuta Comparar datos.');
 }));
 document.querySelector('#auditStorageMigration')?.addEventListener('click',()=>act(async()=>{
  const report=await api('/api/storage/audit');
  feedback(report.matches?'Verificado: los recuentos e importes coinciden. Haz un respaldo antes de cambiar DATA_BACKEND.':
    'Hay '+report.discrepancies.length+' diferencias: '+report.discrepancies.map(x=>x.field).join(', ')+'. No cambies aún de base.',!report.matches);
 }));
 document.querySelector('#storageWattsForm')?.addEventListener('submit',e=>{e.preventDefault();act(async()=>{
  const watts=Number(new FormData(e.target).get('averageWatts'));
  await api('/api/settings/electricity',{method:'POST',data:{averageWatts:watts}});
  await load();toast('Potencia de impresora actualizada.');
 })});
 document.querySelector('#storageTariffForm')?.addEventListener('submit',e=>{e.preventDefault();act(async()=>{
  const fd=new FormData(e.target);
  await api('/api/settings/electricity/tariffs',{method:'POST',data:{
   clpPerKwh:Number(fd.get('clpPerKwh')),effectiveFrom:String(fd.get('effectiveFrom')),note:String(fd.get('note')||'')
  }});
  await load();toast('Nueva tarifa registrada sin alterar pedidos históricos.');
 })});
}
