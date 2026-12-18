// Fuentes disponibles para el nombre en relieve. Todas son libres (licencia OFL) y de trazo grueso, para que se impriman bien.
// Cada producto personalizable define una fuente fija o varias entre las que elige el cliente.
export const NAME_FONTS=Object.freeze([
  {id:'pacifico',label:'Pacifico',style:'Cursiva redondeada',file:'Pacifico-Regular.ttf',connected:true},
  {id:'lobster',label:'Lobster',style:'Cursiva gruesa',file:'Lobster-Regular.ttf',connected:true},
  {id:'dancing',label:'Dancing Script',style:'Cursiva elegante',file:'DancingScript-Bold.ttf',connected:true},
  {id:'fredoka',label:'Fredoka',style:'Redondeada, infantil',file:'Fredoka-Bold.ttf',connected:false},
  {id:'alfa',label:'Alfa Slab One',style:'Clásica con serifa gruesa',file:'AlfaSlabOne-Regular.ttf',connected:false},
  {id:'poppins',label:'Poppins',style:'Imprenta moderna',file:'Poppins-ExtraBold.ttf',connected:false}
]);
export const DEFAULT_FONT='pacifico';
export const fontById=id=>NAME_FONTS.find(f=>f.id===id)||null;

// Configuración de fuentes de un producto: {default, choices}. Con 2 o más «choices» el cliente elige; si no, la fuente es fija.
export function normalizeFonts(input){
  const def=fontById(input?.default)?input.default:DEFAULT_FONT;
  let choices=Array.isArray(input?.choices)?[...new Set(input.choices.filter(id=>fontById(id)))]:[];
  if(choices.length<2)return {default:def,choices:[]};
  if(!choices.includes(def))choices=[def,...choices];
  return {default:def,choices};
}
// Fuente que se usa para un nombre: la que pidió el cliente si el producto la permite; si no, la predeterminada.
export function allowedFont(fonts,id){const f=normalizeFonts(fonts);return f.choices.includes(id)?id:f.default}
// Versión para el catálogo público (solo lo que necesita el cliente).
export function publicFonts(fonts){
  const f=normalizeFonts(fonts),info=id=>{const x=fontById(id);return {id:x.id,label:x.label,style:x.style}};
  return {default:f.default,choices:f.choices.map(info)};
}

const cache=new Map();
// Navegador: descarga y lee la fuente una sola vez. «parseFont» viene del motor (name-relief.js).
export function loadNameFont(id,parseFont){
  const f=fontById(id)||fontById(DEFAULT_FONT);
  if(!cache.has(f.id))cache.set(f.id,fetch('/fonts/'+f.file).then(async r=>{if(!r.ok)throw new Error('No se pudo cargar la tipografía.');return parseFont(await r.arrayBuffer())}).catch(e=>{cache.delete(f.id);throw e}));
  return cache.get(f.id);
}
