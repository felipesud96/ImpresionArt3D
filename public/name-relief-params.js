// Parámetros del nombre en relieve y su validación. Sin dependencias: lo usan el navegador, el servidor y los tests.
export const DEFAULT_PARAMS=Object.freeze({
  fuente:'Pacifico',
  baseMm:4.0,            // grosor del adorno
  relieveMm:1.0,         // cuánto sobresale el nombre sobre el adorno (texto = base + relieve)
  anclaAx:-24.87,        // borde izquierdo del nombre (debe apoyarse en la hoja)
  anclaBx:37.96,         // borde derecho del nombre (debe entrar en el aro)
  zonaA:[-27,-14],       // tramo horizontal donde se exige contacto en A
  zonaB:[30,40],         // tramo horizontal donde se exige contacto en B
  contactoMinMm2:1.5,    // solape mínimo con el adorno en cada extremo
  centroY:0.91,          // altura vertical del centro del nombre
  busquedaY:3.0,         // cuánto puede moverse sola hacia arriba/abajo para anclar mejor
  toleranciaUnionMm:0.3, // huecos menores se funden al imprimir
  puenteAnchoMm:1.0,     // ancho de los puentes (puntos de la i, tildes, letras sueltas)
  tamanoLetraMinMm:8.0,  // solo aviso: por debajo cuesta leer el nombre
  salidaMaxMm2:12        // cuánto puede sobresalir una letra fuera del borde del adorno (p. ej. la cola de la última letra)
});

// Límites que acepta el servidor y el formulario (se reutilizan para validar).
export const PARAM_LIMITS=Object.freeze({
  baseMm:[0.4,30],relieveMm:[0,10],anclaAx:[-300,300],anclaBx:[-300,300],
  contactoMinMm2:[0,100],centroY:[-300,300],busquedaY:[0,20],toleranciaUnionMm:[0,2],puenteAnchoMm:[0.4,5],tamanoLetraMinMm:[1,100],salidaMaxMm2:[0,200]
});

export function normalizeParams(input={}){
  const p={...DEFAULT_PARAMS,...Object.fromEntries(Object.entries(input||{}).filter(([k,v])=>v!==undefined&&v!==null&&v!==''))};
  const out={fuente:'Pacifico'};
  for(const [k,[lo,hi]] of Object.entries(PARAM_LIMITS)){
    const n=Number(p[k]);
    if(!Number.isFinite(n)||n<lo||n>hi)throw new Error(`«${k}» debe estar entre ${lo} y ${hi}.`);
    out[k]=n;
  }
  for(const k of ['zonaA','zonaB']){
    const z=p[k];
    if(!Array.isArray(z)||z.length!==2||!z.every(Number.isFinite)||z[0]>=z[1]||Math.abs(z[0])>300||Math.abs(z[1])>300)
      throw new Error(`«${k}» debe ser un tramo [desde, hasta] válido.`);
    out[k]=[Number(z[0]),Number(z[1])];
  }
  // Texto sobre una superficie del modelo (base, placa): altura z de esa superficie. Sin este valor, el adorno es plano.
  if(p.superficieZ!==undefined){const z=Number(p.superficieZ);if(!Number.isFinite(z)||Math.abs(z)>1000)throw new Error('«superficieZ» debe estar entre -1000 y 1000.');out.superficieZ=z}
  // Altura opcional del clic de inicio: la parte superior de la primera letra cae en anclaAy.
  for(const k of ['anclaAy']){
    if(p[k]===undefined)continue;
    const n=Number(p[k]);if(!Number.isFinite(n)||Math.abs(n)>300)throw new Error(`«${k}» debe estar entre -300 y 300.`);
    out[k]=n;
  }
  if(out.anclaBx-out.anclaAx<5)throw new Error('El ancla B debe quedar al menos 5 mm a la derecha de la A.');
  return out;
}


import {normalizeFonts} from './name-fonts.js';
// Normaliza la configuración «personalizable» de un producto (la guarda el servidor).
export function normalizeNameRelief(input,fail=m=>{throw new Error(m)}){
  if(input==null||input===false||input.enabled===false)return null;
  let params;try{params=normalizeParams(input.params)}catch(e){fail(e.message)}
  const sil=input.silhouette;
  if(!Array.isArray(sil)||!sil.length||sil.length>200)fail('Sube el archivo 3MF del adorno para poder ajustar el nombre.');
  let pts=0;
  const silhouette=sil.map(poly=>{
    if(!Array.isArray(poly)||!poly.length)fail('La silueta del adorno no es válida.');
    return poly.map(ring=>{
      if(!Array.isArray(ring)||ring.length<4)fail('La silueta del adorno no es válida.');
      pts+=ring.length;
      return ring.map(p=>{
        if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>500||Math.abs(p[1])>500)fail('La silueta del adorno no es válida.');
        return [Math.round(p[0]*100)/100,Math.round(p[1]*100)/100];
      });
    });
  });
  if(pts>6000)fail('La silueta del adorno es demasiado detallada.');
  const t=input.template||{};
  return {
    enabled:true,params,silhouette,
    template:{name:String(t.name||'').slice(0,120),path:String(t.path||'').slice(0,300),thicknessMm:Number.isFinite(Number(t.thicknessMm))?Number(t.thicknessMm):params.baseMm},
    fonts:normalizeFonts(input.fonts),
    fieldLabel:String(input.fieldLabel||'Nombre').trim().slice(0,70)||'Nombre'
  };
}

