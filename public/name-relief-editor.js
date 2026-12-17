// Sección «Producto personalizable» del editor de productos: sube el 3MF del adorno, deja ajustar
// los parámetros del nombre en relieve y prueba nombres con vista previa. Todo corre en el navegador.
import {DEFAULT_PARAMS} from './name-relief-params.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(label,name,value,hint='',step='0.01')=>`<label class="field"><span>${label}</span><input type="number" name="nr_${name}" step="${step}" value="${esc(value)}">${hint?`<small class="hint">${hint}</small>`:''}</label>`;

export function nameReliefSectionMarkup(product){
  const c=product?.nameRelief,p={...DEFAULT_PARAMS,...(c?.params||{})};
  return `<div class="name-relief-editor full" data-name-relief>
 <p class="subtle-note">El cliente escribe un nombre y la app lo ajusta solo: parte apoyado en una hoja (ancla A), llega hasta el borde del adorno (ancla B) y sobresale del adorno solo lo que indiques. El tamaño de las letras no tiene límite: importa que el inicio y el final queden firmes.</p>
 <input type="hidden" name="nr_json" value="${esc(c?JSON.stringify({silhouette:c.silhouette,template:c.template,fieldLabel:c.fieldLabel}):'')}">
 <label class="field full"><span>Archivo del adorno (3MF de Creality Print u OrcaSlicer)</span><input type="file" name="nr_file" accept=".3mf"><small class="hint" data-nr-file>${c?esc('Cargado: '+(c.template?.name||'adorno')+'. Sube otro solo si quieres reemplazarlo.'):'Sube el adorno sin el nombre, o con él: el texto del proyecto se ignora.'}</small></label>
 ${num('Grosor del adorno (mm)','baseMm',p.baseMm,'Se toma del archivo al subirlo.')}
 ${num('Relieve del nombre (mm)','relieveMm',p.relieveMm,'Cuánto sobresale. 1 mm → letras de 5 mm si el adorno es de 4 mm.')}
 ${num('Ancla A · inicio (x, mm)','anclaAx',p.anclaAx,'Dónde parte la primera letra (sobre una hoja).')}
 ${num('Ancla B · final (x, mm)','anclaBx',p.anclaBx,'Dónde termina la última letra (en el aro).')}
 ${num('Zona de apoyo A: desde (x)','zonaA0',p.zonaA[0])}${num('Zona de apoyo A: hasta (x)','zonaA1',p.zonaA[1])}
 ${num('Zona de apoyo B: desde (x)','zonaB0',p.zonaB[0])}${num('Zona de apoyo B: hasta (x)','zonaB1',p.zonaB[1])}
 ${num('Altura del centro (y, mm)','centroY',p.centroY,'Se usa si no marcas el inicio y el final con clic.')}
 ${num('Altura de la parte superior de la 1.ª letra (y, mm)','anclaAy',p.anclaAy??'','Se llena sola con el clic de inicio.')}
 ${num('Búsqueda vertical (± mm)','busquedaY',p.busquedaY,'Cuánto puede subir o bajar para apoyarse mejor.')}
 ${num('Apoyo mínimo (mm²)','contactoMinMm2',p.contactoMinMm2,'Superficie mínima de contacto en cada extremo.')}
 ${num('Salida permitida (mm²)','salidaMaxMm2',p.salidaMaxMm2,'Cuánto puede sobresalir una letra fuera del borde (por ejemplo, la cola de la última). Sube el valor si te rechaza nombres que ves bien.')}
 ${num('Ancho de puentes (mm)','puenteAnchoMm',p.puenteAnchoMm,'Unen letras sueltas al adorno. Los puntos de la i y las tildes no se unen: se pegan a mano.')}
 <div class="name-relief-tester full">
   <label class="field"><span>Probar con un nombre</span><input type="text" data-nr-name value="Juan Pablo" maxlength="40" autocomplete="off"></label>
   <div class="name-relief-status" data-nr-status role="status" aria-live="polite"></div>
   <div class="name-relief-pick" role="group" aria-label="Marcar en la imagen">
     <span class="subtle-note" data-nr-pickhint>Marca con un clic en la imagen:</span>
     <button type="button" class="button small light" data-nr-pick="A">1. Arriba de la primera letra</button>
     <button type="button" class="button small light" data-nr-pick="B">2. Dónde termina el nombre</button>
   </div>
   <div class="name-relief-preview" data-nr-preview></div>
 </div>
</div>`;
}

const optY=form=>Object.fromEntries(['anclaAy'].map(k=>[k,form.elements['nr_'+k]?.value]).filter(([,v])=>v!==undefined&&v!==''&&Number.isFinite(Number(v))).map(([k,v])=>[k,Number(v)]));
// Lee los parámetros del formulario. Devuelve null si la opción está desactivada.
export function readNameRelief(form){
  const root=form.querySelector('[data-name-relief]');
  const json=form.elements.nr_json;
  if(!root||!json||json.disabled)return null;
  const stored=json.value?JSON.parse(json.value):null;
  const v=n=>Number(form.elements['nr_'+n].value);
  return {enabled:true,silhouette:stored?.silhouette||[],template:stored?.template||{},fieldLabel:stored?.fieldLabel||'Nombre',
    params:{fuente:'Pacifico',baseMm:v('baseMm'),relieveMm:v('relieveMm'),anclaAx:v('anclaAx'),anclaBx:v('anclaBx'),
      zonaA:[v('zonaA0'),v('zonaA1')],zonaB:[v('zonaB0'),v('zonaB1')],centroY:v('centroY'),busquedaY:v('busquedaY'),...optY(form),
      contactoMinMm2:v('contactoMinMm2'),puenteAnchoMm:v('puenteAnchoMm'),salidaMaxMm2:v('salidaMaxMm2'),toleranciaUnionMm:DEFAULT_PARAMS.toleranciaUnionMm,tamanoLetraMinMm:DEFAULT_PARAMS.tamanoLetraMinMm}};
}

const fileToDataURL=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(new Error('No se pudo leer el archivo.'));r.readAsDataURL(file)});

export function bindNameReliefEditor(form,{api,toast}){
  const root=form.querySelector('[data-name-relief]');if(!root)return;
  let engine=null,font=null,timer=0,seq=0;
  const status=root.querySelector('[data-nr-status]'),preview=root.querySelector('[data-nr-preview]'),fileNote=root.querySelector('[data-nr-file]');
  const stored=()=>form.elements.nr_json.value?JSON.parse(form.elements.nr_json.value):null;
  const load=async()=>{
    if(!engine){
      engine=await import('./name-relief.js');
      const res=await fetch('/fonts/Pacifico-Regular.ttf');if(!res.ok)throw new Error('No se pudo cargar la tipografía.');
      font=engine.parseFont(await res.arrayBuffer());
    }
  };
  const refresh=async()=>{
    const my=++seq,s=stored();
    if(!s?.silhouette?.length){status.textContent='Sube el archivo 3MF del adorno para probar nombres.';preview.innerHTML='';return}
    try{
      await load();if(my!==seq)return;
      const r=readNameRelief(form)||{params:{}};
      const name=root.querySelector('[data-nr-name]').value;
      const res=engine.fitName({font,silhouette:s.silhouette},name,r.params);
      status.className='name-relief-status '+(res.ok?'is-ok':'is-bad');
      status.textContent=res.ok?`Listo: letras de ${res.emMm.toFixed(1)} mm, apoyo ${res.contactoA.toFixed(1)} y ${res.contactoB.toFixed(1)} mm²${res.puentes?`, ${res.puentes} puente(s)`:''}${res.puntosSinUnir?`, ${res.puntosSinUnir} punto(s) o tilde(s) para pegar a mano`:''}. Altura total ${res.alturaTotalMm} mm.`:res.problems.join(' ');
      preview.innerHTML=engine.previewSvg({silhouette:s.silhouette,result:res,size:420});
    }catch(e){status.className='name-relief-status is-bad';status.textContent=e.message}
  };
  // Clic en la imagen: fija el ancla (x) y su zona de apoyo; con ambos puntos también ajusta la altura (y).
  let picking=null;const picked={};
  const setField=(name,v)=>{const el=form.elements['nr_'+name];if(el)el.value=String(Math.round(v*100)/100)};
  root.querySelectorAll('[data-nr-pick]').forEach(b=>b.addEventListener('click',()=>{
    picking=picking===b.dataset.nrPick?null:b.dataset.nrPick;
    root.querySelectorAll('[data-nr-pick]').forEach(x=>x.classList.toggle('primary',x.dataset.nrPick===picking));
    preview.classList.toggle('is-picking',Boolean(picking));
    root.querySelector('[data-nr-pickhint]').textContent=picking==='A'?'Haz clic en la imagen donde va la parte superior de la primera letra →':picking==='B'?'Ahora haz clic en la imagen donde termina la última letra →':'Marca con un clic en la imagen:';
  }));
  preview.addEventListener('click',e=>{
    const svg=e.target.closest('svg');if(!picking||!svg)return;
    const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
    const w=pt.matrixTransform(svg.getScreenCTM().inverse());
    const x=w.x,y=-w.y;
    if(picking==='A'){setField('anclaAx',x);setField('zonaA0',x-2);setField('zonaA1',x+11)}
    else{setField('anclaBx',x);setField('zonaB0',x-8);setField('zonaB1',x+2)}
    if(picking==='A'){setField('anclaAy',y);setField('busquedaY',Math.min(Number(form.elements.nr_busquedaY.value)||0,1))}
    picking=null;preview.classList.remove('is-picking');root.querySelector('[data-nr-pickhint]').textContent='Marca con un clic en la imagen:';
    root.querySelectorAll('[data-nr-pick]').forEach(x=>x.classList.remove('primary'));
    refresh();
  });
  const later=()=>{clearTimeout(timer);timer=setTimeout(refresh,250)};
  root.addEventListener('input',e=>{if(e.target.matches('[data-nr-name],input[name^="nr_"]:not([type=file]):not([type=hidden])'))later()});
  form.elements.nr_file.addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!/\.3mf$/i.test(file.name))return toast('Sube un archivo 3MF.',true);
    if(file.size>10*1024*1024)return toast('El archivo supera el máximo de 10 MB.',true);
    fileNote.textContent='Leyendo el adorno…';
    try{
      await load();
      const buf=await file.arrayBuffer();
      const out=await engine.silhouetteFromThreeMF(buf);
      let path='';
      try{path=(await api('/api/3d/models/upload',{method:'POST',data:{fileName:file.name,mimeType:'model/3mf',dataUrl:await fileToDataURL(file)}})).path||''}
      catch(err){toast('Se leyó el adorno, pero no se pudo guardar el archivo original: '+err.message,true)}
      form.elements.nr_json.value=JSON.stringify({silhouette:out.silhouette,template:{name:file.name,path,thicknessMm:out.thicknessMm},fieldLabel:stored()?.fieldLabel||'Nombre'});
      form.elements.nr_baseMm.value=out.thicknessMm;
      fileNote.textContent=`Adorno leído: ${out.bounds.w.toFixed(1)} × ${out.bounds.h.toFixed(1)} mm, grosor ${out.thicknessMm} mm${out.ignoredTextParts?' (se ignoró el texto del proyecto)':''}.`;
      refresh();
    }catch(err){fileNote.textContent=err.message;toast(err.message,true)}
  });
  refresh();
}
