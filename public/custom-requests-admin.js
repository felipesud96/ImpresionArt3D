// Panel del administrador: solicitudes de nombre personalizado que llegan del catálogo público.
const escDefault=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clp=n=>'$'+Math.round(Number(n)||0).toLocaleString('es-CL');
const fmt=iso=>{const [y,m,d]=String(iso||'').split('-');return d?`${d}-${m}-${y}`:'—'};
export function configFor(state,code){
  const list=state?.products||[],p=list.find(x=>x.code===code);
  const base=p?.nameRelief?.enabled?p:list.find(x=>x.code===p?.baseCode&&x.nameRelief?.enabled);
  return base?.nameRelief||null;
}
const PRINT_LABEL={queued:'En cola para laminar',slicing:'Laminando…',ready:'Listo en la impresora','start-requested':'Iniciando…',printing:'Imprimiendo',done:'Impresión terminada',failed:'Con error',manual:'Hacer a mano'};
const STATUS_CLASS={'Por aprobar':'warn','Aprobada':'ok','Rechazada':'muted'};

export function customRequestsPanel(data,state,{esc=escDefault}={}){
  if(state?.dataBackend!=='postgres')return '';
  const requests=data?.requests||[],s=data?.settings;
  const pending=requests.filter(r=>r.status==='Por aprobar').length;
  const groupLine=r=>{
    if(!(r.groupCount>1)||r.groupIndex!==0)return '';
    const sib=requests.filter(x=>x.groupId===r.groupId),manual=sib.filter(x=>x.review?.manual).length;
    return `<p class="subtle-note"><strong>${sib.length} nombres:</strong> ${sib.length-manual} listos para imprimir${manual?` · <span class="neg">${manual} para hacer a mano</span>`:''}</p>`;
  };
  const card=r=>{
    const phone=String(r.phone||''),wa=phone?`https://wa.me/${esc(phone)}?text=${encodeURIComponent(`Hola ${r.customer}, recibimos tu solicitud ${r.reference} (${r.productName} con el nombre "${r.name}"). Total ${clp(r.total)}.`)}`:'';
    return `<article class="card panel-pad custom-request" data-request="${esc(r.id)}">
 <div class="section-head"><div><h3>${esc(r.name)} <small class="subtle-note">· ${esc(r.productName)} × ${esc(r.quantity)}</small></h3>
  ${groupLine(r)}${r.review?.manual?`<p class="helper-warning">Se encontró un error y el archivo no se puede generar solo: hay que hacer este nombre a mano. ${esc((r.review.problems||[])[0]||'')}</p>`:''}<p class="subtle-note">${esc(r.reference)}${r.groupCount>1?` · nombre ${esc(r.groupIndex+1)} de ${esc(r.groupCount)}`:''} · ${esc(r.customer)}${phone?` · <a href="${wa}" target="_blank" rel="noopener noreferrer">${esc(phone)}</a>`:''}${r.color?` · ${esc(r.color)}`:''}</p></div>
  <span class="pill ${STATUS_CLASS[r.status]||''}">${esc(r.status)}${r.orderRow?` · Pedido #${esc(r.orderRow)}`:''}</span></div>
 <div class="custom-request-body"><div class="custom-request-preview" data-request-preview></div>
  <dl class="custom-request-facts"><div><dt>Entrega</dt><dd>${esc(r.tierLabel)} · ${fmt(r.deliveryDate)}</dd></div>
   <div><dt>Total</dt><dd>${clp(r.total)}${r.fee?` <small>(incluye urgencia ${clp(r.fee)})</small>`:''}</dd></div>
   <div><dt>Comprobante</dt><dd>${r.boleta==='Sí'?`Boleta con IVA incluido (${clp(r.ivaIncluded)})`:'Simple, sin IVA'}</dd></div>
   ${r.print?.actualHours?`<div><dt>Tiempo real</dt><dd>${esc(r.print.actualHours)} h${r.estimatedHours?` <small>· estimado ${esc(r.estimatedHours)} h</small>`:''}</dd></div>`:''}
   ${r.print?`<div><dt>Impresión</dt><dd>${esc(PRINT_LABEL[r.print.state]||r.print.state)}${r.print.message?` <small>· ${esc(r.print.message)}</small>`:''}</dd></div>`:''}
   <div><dt>Estado del diseño</dt><dd data-request-fit>Revisando…</dd></div></dl></div>
 <div class="button-row"><button class="button" type="button" data-request-download="${esc(r.id)}">Descargar 3MF</button>
  ${r.print?.state==='ready'?`<button class="button primary" type="button" data-request-start="${esc(r.id)}">Cama libre · iniciar impresión</button>`:''}${r.print?.state==='manual'?`<button class="button primary" type="button" data-request-manual="${esc(r.id)}">Marcar hecha a mano</button>`:''}${r.print?.state==='failed'?`<button class="button" type="button" data-request-retry="${esc(r.id)}">Reintentar</button>${r.print.wasteRow?'':`<button class="button" type="button" data-request-waste="${esc(r.id)}" data-color="${esc(r.color||'')}">Registrar merma</button>`}`:''}
  ${r.status==='Por aprobar'&&r.groupCount>1&&r.groupIndex>0?'<span class="subtle-note">Se aprueba junto con el primer nombre de la solicitud.</span>':''}
  ${r.status==='Por aprobar'&&!(r.groupCount>1&&r.groupIndex>0)?`<button class="button primary" type="button" data-request-approve="${esc(r.id)}">${r.groupCount>1?`Aprobar pedido completo (${esc(r.groupCount)} nombres)`:'Aprobar y crear pedido'}</button><button class="button danger" type="button" data-request-reject="${esc(r.id)}">Rechazar${r.groupCount>1?' todo':''}</button>`:''}</div></article>`;
  };
  const tier=(id,label)=>{const t=s?.tiers?.find(x=>x.id===id)||{};
    return `<fieldset class="rush-tier"><legend>${esc(label)}</legend>
 <label class="field"><span>Días</span><input type="number" min="1" max="60" name="${id}_days" value="${esc(t.days)}"></label>
 <label class="field"><span>Recargo base ($)</span><input type="number" min="0" step="100" name="${id}_base" value="${esc(t.base)}"></label>
 <label class="field"><span>Horas incluidas</span><input type="number" min="0" step="0.5" name="${id}_hours" value="${esc(t.includedHours)}"></label>
 <label class="field"><span>Por hora extra ($)</span><input type="number" min="0" step="100" name="${id}_extra" value="${esc(t.perExtraHour)}"></label></fieldset>`};
  return `<section class="card panel-pad custom-requests"><div class="section-head"><div><h2>Solicitudes de pedidos personalizados</h2>
 <p class="subtle-note">Llegan desde el catálogo público. Revisa el diseño, descarga el 3MF para Creality Print y aprueba para crear el pedido.</p></div><span class="pill ${pending?'warn':''}">${pending} por aprobar</span></div>
 ${requests.length?`<div class="custom-request-list">${requests.map(card).join('')}</div>`:'<p class="subtle-note">Todavía no hay solicitudes.</p>'}
 <details class="rush-settings section-space"><summary>Plazos y recargos por urgencia</summary>
 <form id="rushSettingsForm" class="studio-form"><label class="field"><span>Horas de impresión por día</span><input type="number" min="1" max="24" step="0.5" name="hoursPerDay" value="${esc(s?.hoursPerDay??10)}"></label>
 ${tier('semana','Entrega en 1 semana')}${tier('express','Entrega en 3 días')}
 <p class="subtle-note full">Recargo = base + (horas del pedido − horas incluidas) × valor por hora extra. Una urgencia solo se ofrece si es más rápida que la entrega normal y las horas caben antes de la fecha.</p>
 <button class="button primary full" type="submit">Guardar plazos y recargos</button></form></details></section>`;
}

const downloadBlob=(bytes,name)=>{const url=URL.createObjectURL(new Blob([bytes],{type:'model/3mf'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)};
const safeFile=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 _.-]/g,'').trim().replace(/\s+/g,' ')||'pedido';

export async function bindCustomRequests(root,{api,toast,refresh,state,data}){
  const panel=root.querySelector('.custom-requests');if(!panel)return;
  let engine=null,font=null;
  const load=async()=>{if(engine)return;engine=await import('./name-relief.js');
    const r=await fetch('/fonts/Pacifico-Regular.ttf');if(!r.ok)throw new Error('No se pudo cargar la tipografía.');font=engine.parseFont(await r.arrayBuffer())};
  const fits=new Map();
  const fitFor=async r=>{
    if(fits.has(r.id))return fits.get(r.id);
    const cfg=configFor(state,r.code);if(!cfg)throw new Error('El producto ya no tiene configuración de nombre.');
    await load();const fit=engine.fitName({font,silhouette:cfg.silhouette},r.name,cfg.params);
    const out={fit,cfg};fits.set(r.id,out);return out;
  };
  for(const r of data.requests||[]){
    const card=panel.querySelector(`[data-request="${CSS.escape(r.id)}"]`);if(!card)continue;
    fitFor(r).then(({fit,cfg})=>{
      card.querySelector('[data-request-preview]').innerHTML=engine.previewSvg({silhouette:cfg.silhouette,result:fit,showAnchors:false,size:260});
      const el=card.querySelector('[data-request-fit]');el.textContent=fit.ok?`Listo: letras de ${fit.emMm.toFixed(1)} mm, ${fit.puentes} puente(s)`:fit.problems.join(' ');el.className=fit.ok?'is-ok':'is-bad';
    }).catch(e=>{card.querySelector('[data-request-fit]').textContent=e.message});
  }
  panel.querySelectorAll('[data-request-download]').forEach(btn=>btn.addEventListener('click',async()=>{
    const r=data.requests.find(x=>x.id===btn.dataset.requestDownload);btn.disabled=true;
    try{
      const {fit,cfg}=await fitFor(r),mod=await import('./model-3mf.js');
      if(cfg.params.superficieZ!==undefined){                       // texto sobre el modelo original: lo arma el servidor
        const out=await api(`/api/custom/requests/${encodeURIComponent(r.id)}/3mf`);
        const bin=Uint8Array.from(atob(out.base64),c=>c.charCodeAt(0));downloadBlob(bin,out.fileName);
        if(!out.ok)toast('Se descargó, pero revisa el diseño.',true);return;
      }
      if(!fit.polygons.length)throw new Error('No se pudo dibujar el nombre.');
      const bytes=mod.buildThreeMF({silhouette:cfg.silhouette,namePolygons:fit.polygons,baseMm:cfg.params.baseMm,relieveMm:cfg.params.relieveMm,title:`${r.productName} ${r.name}`});
      downloadBlob(bytes,`${safeFile(r.reference+' '+r.name)}.3mf`);
      if(!fit.ok)toast('Se descargó, pero revisa el diseño: '+fit.problems.join(' '),true);
    }catch(e){toast(e.message,true)}finally{btn.disabled=false}
  }));
  const decide=async(id,decision,message)=>{
    try{
      const reason=decision==='reject'?(prompt('Motivo del rechazo (opcional)')??null):'';
      if(reason===null)return;
      const out=await api(`/api/custom/requests/${encodeURIComponent(id)}/decision`,{method:'POST',data:{decision,reason}});
      toast(decision==='approve'?`Pedido #${out.orderRow} creado.`:message);await refresh();
    }catch(e){toast(e.message,true)}
  };
  panel.querySelectorAll('[data-request-approve]').forEach(b=>b.addEventListener('click',()=>decide(b.dataset.requestApprove,'approve')));
  panel.querySelectorAll('[data-request-reject]').forEach(b=>b.addEventListener('click',()=>decide(b.dataset.requestReject,'reject','Solicitud rechazada.')));
  panel.querySelectorAll('[data-request-start]').forEach(b=>b.addEventListener('click',async()=>{
    if(!confirm('¿La cama de la impresora está libre y limpia? Al aceptar, la impresión comienza.'))return;
    try{await api(`/api/custom/requests/${encodeURIComponent(b.dataset.requestStart)}/start`,{method:'POST',data:{bedClear:true}});toast('Impresión solicitada. Comenzará en unos segundos.');await refresh()}catch(e){toast(e.message,true)}
  }));
  panel.querySelectorAll('[data-request-retry]').forEach(b=>b.addEventListener('click',async()=>{
    try{await api(`/api/custom/requests/${encodeURIComponent(b.dataset.requestRetry)}/retry`,{method:'POST',data:{}});await refresh()}catch(e){toast(e.message,true)}
  }));
  panel.querySelectorAll('[data-request-manual]').forEach(b=>b.addEventListener('click',async()=>{
    if(!confirm('¿Ya hiciste esta pieza a mano? Se marcará como terminada.'))return;
    try{await api(`/api/custom/requests/${encodeURIComponent(b.dataset.requestManual)}/manual-done`,{method:'POST',data:{}});toast('Marcada como hecha.');await refresh()}catch(e){toast(e.message,true)}
  }));
  panel.querySelectorAll('[data-request-waste]').forEach(b=>b.addEventListener('click',async()=>{
    const grams=Number(prompt('¿Cuántos gramos de filamento se perdieron en la impresión fallida?'));if(!(grams>0))return;
    try{await api(`/api/custom/requests/${encodeURIComponent(b.dataset.requestWaste)}/waste`,{method:'POST',data:{grams,color:b.dataset.color}});toast('Merma registrada en el estado de resultados.');await refresh()}catch(e){toast(e.message,true)}
  }));
  panel.querySelector('#rushSettingsForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const f=e.currentTarget.elements,n=k=>Number(f[k].value);
    const tier=id=>({id,days:n(id+'_days'),base:n(id+'_base'),includedHours:n(id+'_hours'),perExtraHour:n(id+'_extra')});
    try{await api('/api/custom/settings',{method:'PUT',data:{hoursPerDay:n('hoursPerDay'),tiers:[tier('semana'),tier('express')]}});toast('Plazos y recargos guardados.');await refresh()}
    catch(err){toast(err.message,true)}
  });
}
