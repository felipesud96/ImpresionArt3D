// Sección «Producto personalizable» del editor de productos: sube el 3MF del adorno, deja ajustar
// los parámetros del nombre en relieve y prueba nombres con vista previa. Todo corre en el navegador.
import {DEFAULT_PARAMS} from './name-relief-params.js';
import {NAME_FONTS,normalizeFonts,loadNameFont} from './name-fonts.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(label,name,value,hint='',step='0.01')=>`<label class="field"><span>${label}</span><input type="number" name="nr_${name}" step="${step}" value="${esc(value)}">${hint?`<small class="hint">${hint}</small>`:''}</label>`;

export function nameReliefSectionMarkup(product){
  const c=product?.nameRelief,p={...DEFAULT_PARAMS,...(c?.params||{})},fonts=normalizeFonts(c?.fonts),fixed=!fonts.choices.length;
  return `<div class="name-relief-editor full" data-name-relief>
 <p class="subtle-note">El cliente escribe un nombre y la app lo ajusta solo: parte apoyado en una hoja (ancla A), llega hasta el borde del adorno (ancla B) y sobresale del adorno solo lo que indiques. El tamaño de las letras no tiene límite: importa que el inicio y el final queden firmes.</p>
 <input type="hidden" name="nr_json" value="${esc(c?JSON.stringify({silhouette:c.silhouette,template:c.template,fieldLabel:c.fieldLabel}):'')}">
 <label class="field full"><span>Archivo del adorno (3MF de Creality Print u OrcaSlicer)</span><input type="file" name="nr_file" accept=".3mf"><small class="hint" data-nr-file>${c?esc('Cargado: '+(c.template?.name||'adorno')+'. Sube otro solo si quieres reemplazarlo.'):'Sube el adorno sin el nombre, o con él: el texto del proyecto se ignora.'}</small></label>
 <label class="field full"><span>¿Dónde va el texto?</span><select name="nr_modo">
   <option value="plano" ${p.superficieZ===undefined?'selected':''}>Cruzando un adorno plano (como la esfera)</option>
   <option value="superficie" ${p.superficieZ!==undefined?'selected':''}>Sobre una superficie del modelo (base, placa, borde plano)</option></select>
   <small class="hint">Elígelo antes de subir el archivo. «Sobre una superficie» sirve para esculturas con base, pesas, placas o pesebres.</small></label>
 <input type="hidden" name="nr_superficieZ" value="${p.superficieZ??''}">
 <fieldset class="field full name-relief-fonts"><legend>Tipo de letra</legend>
   <label class="field"><span>¿Quién elige la letra?</span><select name="nr_fontMode"><option value="fija" ${fixed?'selected':''}>Yo la fijo: el cliente solo escribe el nombre</option><option value="elige" ${fixed?'':'selected'}>El cliente elige entre las que marque</option></select></label>
   <label class="field"><span data-nr-fontdef-label>${fixed?'Letra del producto':'Letra sugerida (la que aparece primero)'}</span><select name="nr_fontDefault">${NAME_FONTS.map(f=>`<option value="${f.id}" ${f.id===fonts.default?'selected':''}>${esc(f.label)} · ${esc(f.style)}</option>`).join('')}</select></label>
   <div class="full" data-nr-fontchoices ${fixed?'hidden':''}><span class="subtle-note">Letras que puede elegir el cliente (marca al menos 2):</span>
   <div class="button-row">${NAME_FONTS.map(f=>`<label class="check-chip"><input type="checkbox" name="nr_fontChoice" value="${f.id}" ${fonts.choices.includes(f.id)?'checked':''}> ${esc(f.label)}</label>`).join('')}</div>
   <small class="hint">Las cursivas conectadas (Pacifico, Lobster, Dancing Script) quedan en una sola pieza. Las de letras sueltas (Fredoka, Alfa Slab One, Poppins) usan puentes entre letras.</small></div>
   <label class="field"><span>Probar la vista previa con</span><select data-nr-fonttest>${NAME_FONTS.map(f=>`<option value="${f.id}" ${f.id===fonts.default?'selected':''}>${esc(f.label)}</option>`).join('')}</select></label>
 </fieldset>
 <div class="full name-relief-3d" data-nr-3d hidden><p class="subtle-note" data-nr-3dnote></p><div data-nr-3dhost></div><div class="button-row" data-nr-faces></div></div>
 ${num('Grosor del adorno (mm)','baseMm',p.baseMm,'Se toma del archivo al subirlo (solo adornos planos).')}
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
const optZ=form=>{const v=form.elements.nr_superficieZ?.value;return v!==undefined&&v!==''&&Number.isFinite(Number(v))?{superficieZ:Number(v)}:{}};
// Lee los parámetros del formulario. Devuelve null si la opción está desactivada.
export function readNameRelief(form){
  const root=form.querySelector('[data-name-relief]');
  const json=form.elements.nr_json;
  if(!root||!json||json.disabled)return null;
  const stored=json.value?JSON.parse(json.value):null;
  const v=n=>Number(form.elements['nr_'+n].value);
  const picked=[...form.querySelectorAll('input[name=nr_fontChoice]:checked')].map(x=>x.value);
  const fonts=normalizeFonts({default:form.elements.nr_fontDefault?.value,choices:form.elements.nr_fontMode?.value==='elige'?picked:[]});
  return {enabled:true,silhouette:stored?.silhouette||[],template:stored?.template||{},fieldLabel:stored?.fieldLabel||'Nombre',fonts,
    params:{fuente:'Pacifico',baseMm:v('baseMm'),relieveMm:v('relieveMm'),anclaAx:v('anclaAx'),anclaBx:v('anclaBx'),
      zonaA:[v('zonaA0'),v('zonaA1')],zonaB:[v('zonaB0'),v('zonaB1')],centroY:v('centroY'),busquedaY:v('busquedaY'),...optY(form),...optZ(form),
      contactoMinMm2:v('contactoMinMm2'),puenteAnchoMm:v('puenteAnchoMm'),salidaMaxMm2:v('salidaMaxMm2'),toleranciaUnionMm:DEFAULT_PARAMS.toleranciaUnionMm,tamanoLetraMinMm:DEFAULT_PARAMS.tamanoLetraMinMm}};
}

const fileToDataURL=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(new Error('No se pudo leer el archivo.'));r.readAsDataURL(file)});

export function bindNameReliefEditor(form,{api,toast}){
  const root=form.querySelector('[data-name-relief]');if(!root)return;
  let engine=null,timer=0,seq=0;
  const status=root.querySelector('[data-nr-status]'),preview=root.querySelector('[data-nr-preview]'),fileNote=root.querySelector('[data-nr-file]');
  const stored=()=>form.elements.nr_json.value?JSON.parse(form.elements.nr_json.value):null;
  const load=async()=>{
    if(!engine){
      engine=await import('./name-relief.js');engine={...engine,mountPicker:(await import('./surface-picker.js')).mountSurfacePicker};
    }
  };
  const refresh=async()=>{
    const my=++seq,s=stored();
    if(!s?.silhouette?.length){status.textContent='Sube el archivo 3MF del adorno para probar nombres.';preview.innerHTML='';return}
    try{
      await load();if(my!==seq)return;
      const r=readNameRelief(form)||{params:{}};
      const name=root.querySelector('[data-nr-name]').value;
      const font=await loadNameFont(root.querySelector('[data-nr-fonttest]').value,engine.parseFont);if(my!==seq)return;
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
  // Fuentes: «el cliente elige» muestra las casillas y asegura que la letra sugerida esté marcada.
  const fm=form.elements.nr_fontMode,fdef=form.elements.nr_fontDefault,fchoices=root.querySelector('[data-nr-fontchoices]'),ftest=root.querySelector('[data-nr-fonttest]');
  const syncFonts=()=>{
    const pick=fm.value==='elige';fchoices.hidden=!pick;
    root.querySelector('[data-nr-fontdef-label]').textContent=pick?'Letra sugerida (la que aparece primero)':'Letra del producto';
    if(pick){const box=[...form.querySelectorAll('input[name=nr_fontChoice]')].find(x=>x.value===fdef.value);if(box)box.checked=true}
  };
  fm.addEventListener('change',syncFonts);fdef.addEventListener('change',()=>{syncFonts();ftest.value=fdef.value;later()});ftest.addEventListener('change',later);
  syncFonts();
  root.addEventListener('input',e=>{if(e.target.matches('[data-nr-name],input[name^="nr_"]:not([type=file]):not([type=hidden])'))later()});
  // ---- Texto sobre una superficie del modelo: se ve en 3D y se elige con un clic
  const box3d=root.querySelector('[data-nr-3d]'),note3d=root.querySelector('[data-nr-3dnote]'),host3d=root.querySelector('[data-nr-3dhost]'),facesBox=root.querySelector('[data-nr-faces]');
  let picker=null;
  const hide3d=()=>{picker?.dispose();picker=null;box3d.hidden=true};
  const setVal=(n,v)=>{const el=form.elements['nr_'+n];if(el)el.value=String(Math.round(v*100)/100)};
  async function chooseSurface(tris,name,path){
    const faces=engine.findUpFaces(tris);
    if(!faces.length){fileNote.textContent='No encontré una superficie plana libre en ese modelo. Revisa que tenga una base o placa con la cara superior horizontal.';toast(fileNote.textContent,true);return}
    let zmin=Infinity,zmax=-Infinity;for(let i=2;i<tris.length;i+=3){zmin=Math.min(zmin,tris[i]);zmax=Math.max(zmax,tris[i])}
    const apply=i=>{
      const f=faces[i],b=f.bounds,w=b.w;
      form.elements.nr_json.value=JSON.stringify({silhouette:f.polygon,template:{name,path,thicknessMm:+(zmax-zmin).toFixed(3)},fieldLabel:stored()?.fieldLabel||'Mensaje'});
      form.elements.nr_superficieZ.value=String(f.z);
      setVal('relieveMm',1);setVal('baseMm',Math.min(30,Math.max(0.4,+(zmax-zmin).toFixed(2))));
      setVal('anclaAx',b.x0+w*0.1);setVal('anclaBx',b.x1-w*0.1);
      setVal('zonaA0',b.x0);setVal('zonaA1',b.x0+w*0.3);setVal('zonaB0',b.x1-w*0.3);setVal('zonaB1',b.x1);
      setVal('centroY',(b.y0+b.y1)/2);setVal('busquedaY',Math.min(3,b.h/4));setVal('salidaMaxMm2',2);
      form.elements.nr_anclaAy.value='';
      note3d.textContent=`Superficie elegida: ${f.area.toFixed(0)} mm² a ${f.z.toFixed(1)} mm de altura. Ahora marca abajo, con un clic, dónde empieza y dónde termina el texto.`;
      facesBox.querySelectorAll('button').forEach((x,k)=>x.classList.toggle('primary',k===i));
      refresh();
    };
    box3d.hidden=false;
    note3d.textContent='Gira el modelo con el mouse. Las superficies planas libres están pintadas de color: haz clic en la que quieras para el texto.';
    facesBox.replaceChildren(...faces.map((f,i)=>{const b=document.createElement('button');b.type='button';b.className='button small light';b.textContent=`Superficie ${i+1} · ${f.area.toFixed(0)} mm²`;b.addEventListener('click',()=>{picker?.select(i);apply(i)});return b}));
    picker?.dispose();
    try{picker=await engine.mountPicker(host3d,{tris,faces,onPick:apply})}catch(err){toast('No se pudo mostrar el visor 3D: '+err.message+'. Elige la superficie con los botones.',true);picker=null}
    picker?.select(0);apply(0);
    fileNote.textContent=`Modelo leído: ${faces.length} superficie(s) plana(s) disponible(s).`;
  }
  form.elements.nr_modo.addEventListener('change',()=>{if(form.elements.nr_modo.value==='plano'){form.elements.nr_superficieZ.value='';hide3d()}});
  form.elements.nr_file.addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!/\.3mf$/i.test(file.name))return toast('Sube un archivo 3MF.',true);
    if(file.size>10*1024*1024)return toast('El archivo supera el máximo de 10 MB.',true);
    fileNote.textContent='Leyendo el adorno…';
    try{
      await load();
      const buf=await file.arrayBuffer();
      const surface=form.elements.nr_modo.value==='superficie';
      const out=surface?null:await engine.silhouetteFromThreeMF(buf);
      const tris=surface?await engine.trianglesFromThreeMF(buf):null;
      let path='';
      try{path=(await api('/api/3d/models/upload',{method:'POST',data:{fileName:file.name,mimeType:'model/3mf',dataUrl:await fileToDataURL(file)}})).path||''}
      catch(err){toast('Se leyó el modelo, pero no se pudo guardar el archivo original: '+err.message,true)}
      if(surface){await chooseSurface(tris,file.name,path);return}
      form.elements.nr_superficieZ.value='';hide3d();
      form.elements.nr_json.value=JSON.stringify({silhouette:out.silhouette,template:{name:file.name,path,thicknessMm:out.thicknessMm},fieldLabel:stored()?.fieldLabel||'Nombre'});
      form.elements.nr_baseMm.value=out.thicknessMm;
      fileNote.textContent=`Adorno leído: ${out.bounds.w.toFixed(1)} × ${out.bounds.h.toFixed(1)} mm, grosor ${out.thicknessMm} mm${out.ignoredTextParts?' (se ignoró el texto del proyecto)':''}.`;
      refresh();
    }catch(err){fileNote.textContent=err.message;toast(err.message,true)}
  });
  refresh();
}
