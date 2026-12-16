const escDefault=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function studioPage(state,studio,{esc=escDefault,icon=()=>''}={}){
 const templates=studio?.templates||[],jobs=studio?.jobs||[];
 const templateCards=templates.map(t=>'<article class="card panel-pad studio-template"><div class="section-head"><div><h3>'+esc(t.name)+'</h3><p class="subtle-note">'+esc(t.code||'Sin código')+' · '+(t.mode==='custom'?'Personalizable':'Estándar')+'</p></div><span class="pill '+(t.enabled?'green':'gray')+'">'+(t.enabled?'Activa':'Pausada')+'</span></div><div class="studio-meta"><span>Archivo: '+esc(t.fileName||'Pendiente')+'</span><span>Fuente: '+esc(t.font||'Pacifico')+'</span><span>Espesor: '+esc(t.baseThickness??'—')+' mm</span><span>Relieve: +'+esc(t.relief??'—')+' mm</span></div><div class="studio-meta"><span>Punto inicial: '+esc(t.startAnchor?.label||'Sin definir')+'</span><span>Punto final: '+esc(t.endAnchor?.label||'Sin definir')+'</span></div><p class="subtle-note">'+esc(t.notes||'Sin observaciones')+'</p></article>').join('');
 const jobCards=jobs.slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).map(j=>'<article class="studio-job"><div><strong>'+esc(j.title)+'</strong><small>'+esc(j.templateName||'Producto estándar')+' · '+esc(j.status)+'</small><small>'+esc(j.color||'Color por definir')+' · '+esc(j.customer||'Pedido interno')+'</small></div><div class="studio-job-actions">'+(j.status==='Pendiente de revisión'?'<button class="button small" data-studio-job="'+esc(j.id)+'" data-studio-status="Aprobado">Aprobar</button>':'')+(j.status==='Aprobado'?'<button class="button small primary" data-studio-job="'+esc(j.id)+'" data-studio-status="Listo para laminar">Preparar</button>':'')+'</div></article>').join('');
 return '<section class="studio-intro card panel-pad"><div class="kicker">NUEVO MÓDULO</div><h2>Plantillas 3D y cola de impresión</h2><p>Sube el archivo maestro, define los parámetros y separa los productos personalizables de los estándar. Esta primera fase administra plantillas y trabajos; todavía no genera mallas 3D ni G-code automáticamente.</p><div class="studio-safety"><strong>Seguridad activa:</strong> ningún trabajo se envía ni comienza a imprimir desde esta pantalla.</div></section>'+
 '<div class="studio-layout"><section class="card panel-pad"><div class="section-head"><div><h2>Crear plantilla 3D</h2><p class="subtle-note">Los puntos A y B se guardan como referencias para el motor geométrico.</p></div></div>'+
 '<form id="studioTemplateForm" class="studio-form">'+
 '<label class="field"><span>Nombre de la plantilla</span><input name="name" required maxlength="100" placeholder="Esfera navideña modelo 1"></label>'+
 '<label class="field"><span>Código interno</span><input name="code" maxlength="40" placeholder="ESF-M1"></label>'+
 '<label class="field"><span>Modalidad del catálogo</span><select name="mode"><option value="custom">Personalizable</option><option value="standard">Estándar (sin cambios del cliente)</option></select></label>'+
 '<label class="field"><span>Archivo maestro 3D (.3mf o .stl)</span><input type="file" name="modelFile" accept=".3mf,.stl" required><small class="hint">Máximo 12 MB por archivo en esta primera versión.</small></label>'+
 '<label class="field"><span>Fuente</span><input name="font" value="Pacifico" maxlength="60"></label>'+
 '<label class="field"><span>Espesor base (mm)</span><input name="baseThickness" type="number" min="0.1" max="100" step="0.1" value="4" required></label>'+
 '<label class="field"><span>Relieve adicional del texto (mm)</span><input name="relief" type="number" min="0" max="10" step="0.1" value="1" required></label>'+
 '<div class="studio-anchor full"><strong>Punto A · Inicio del nombre</strong><label class="field"><span>Referencia</span><input name="startLabel" maxlength="100" placeholder="Ej. unión con hoja"></label><div class="studio-coords"><input name="startX" type="number" step="0.01" placeholder="X"><input name="startY" type="number" step="0.01" placeholder="Y"><input name="startZ" type="number" step="0.01" placeholder="Z"></div></div>'+
 '<div class="studio-anchor full"><strong>Punto B · Término del nombre</strong><label class="field"><span>Referencia</span><input name="endLabel" maxlength="100" placeholder="Ej. borde inferior de esfera"></label><div class="studio-coords"><input name="endX" type="number" step="0.01" placeholder="X"><input name="endY" type="number" step="0.01" placeholder="Y"><input name="endZ" type="number" step="0.01" placeholder="Z"></div></div>'+
 '<label class="field"><span>¿Qué puede personalizar el cliente?</span><select name="personalization"><option value="name,color">Nombre y color</option><option value="color">Solo color</option><option value="none">Nada (producto estándar)</option></select></label>'+
 '<label class="field"><span>Perfil de impresión</span><input name="printProfile" value="Ender-3 V3 KE · PLA · 0,4 mm" maxlength="120"></label>'+
 '<label class="field full"><span>Notas y límites</span><textarea name="notes" rows="3" maxlength="500" placeholder="Máximo de caracteres, zonas protegidas, uniones requeridas…"></textarea></label>'+
 '<button class="button primary full" type="submit">Guardar plantilla</button><p class="subtle-note full" id="studioTemplateMessage">El archivo se almacenará de forma privada. Las coordenadas A/B son referencias de configuración; el editor visual sobre la malla se implementará al validar el primer archivo real.</p></form></section>'+
 '<section class="card panel-pad"><div class="section-head"><div><h2>Mis plantillas</h2><p class="subtle-note">Configuración independiente por cada diseño.</p></div><span class="pill">'+templates.length+' registradas</span></div>'+(templateCards||'<p class="subtle-note">Todavía no hay plantillas 3D. Comienza con una de tus esferas.</p>')+
 '<div class="studio-divider"></div><div class="section-head"><div><h2>Cola de trabajos</h2><p class="subtle-note">Solo se preparan y revisan; no se ejecuta ninguna impresión.</p></div><span class="pill">'+jobs.length+' trabajos</span></div>'+(jobCards||'<p class="subtle-note">La cola todavía está vacía.</p>')+
 '<div class="studio-cloud"><strong>Conexión de impresión</strong><p>Creality Cloud: enlace disponible para abrir manualmente. La API pública para cargar G-code e iniciar la impresión no está verificada; por eso el envío automático permanece desactivado.</p><a class="button" href="https://www.crealitycloud.com/" target="_blank" rel="noopener noreferrer">Abrir Creality Cloud</a></div></section></div>';
}
export function bindStudioPage(root,{api,toast,refresh}){
 const form=root.querySelector('#studioTemplateForm');
 form?.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.currentTarget,button=f.querySelector('[type=submit]'),msg=f.querySelector('#studioTemplateMessage'),file=f.elements.modelFile.files?.[0];
  if(!file)return toast('Selecciona un archivo 3MF o STL.',true);
  if(file.size>12*1024*1024)return toast('El archivo supera el máximo de 12 MB.',true);
  if(!/\.(3mf|stl)$/i.test(file.name))return toast('Formato no admitido. Usa 3MF o STL.',true);
  button.disabled=true;msg.textContent='Subiendo archivo privado y guardando parámetros…';
  try{
   const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('No se pudo leer el archivo.'));reader.readAsDataURL(file)});
   const uploaded=await api('/api/3d/models/upload',{method:'POST',data:{fileName:file.name,mimeType:file.type||'application/octet-stream',dataUrl}});
   const val=name=>f.elements[name].value;
   const number=name=>val(name)===''?null:Number(val(name));
   await api('/api/3d/templates',{method:'POST',data:{name:val('name'),code:val('code'),mode:val('mode'),fileName:file.name,filePath:uploaded.path,font:val('font')||'Pacifico',baseThickness:number('baseThickness'),relief:number('relief'),startAnchor:{label:val('startLabel'),x:number('startX'),y:number('startY'),z:number('startZ')},endAnchor:{label:val('endLabel'),x:number('endX'),y:number('endY'),z:number('endZ')},personalization:val('personalization'),printProfile:val('printProfile'),notes:val('notes'),enabled:true}});
   toast('Plantilla guardada. Falta validar la geometría con el archivo maestro.');await refresh();
  }catch(error){msg.textContent=error.message;toast(error.message,true)}
  finally{button.disabled=false}
 });
 root.querySelectorAll('[data-studio-job]').forEach(btn=>btn.addEventListener('click',async()=>{
  try{await api('/api/3d/jobs/'+encodeURIComponent(btn.dataset.studioJob)+'/status',{method:'PATCH',data:{status:btn.dataset.studioStatus}});await refresh()}
  catch(error){toast(error.message,true)}
 }));
}
