// Carrete de aspecto fotográfico: una sola imagen WebP con transparencias.
// El filtro transforma el filamento cian a cualquier tono sin colorear el plástico negro.
const SPOOL_PHOTO='/assets/filament/spool-photo.webp';
let spoolId=0;
function colorTone(hex){
 const color=/^#[0-9a-fA-F]{6}$/.test(String(hex||''))?String(hex).toLowerCase():'#a7b5c2';
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
 // La foto original tiene un canal verde luminoso en la bobina y tonos casi
 // neutros en el plástico. Interpolar desde el rojo preserva sus grises y sombras.
 const rows=rgb.map(channel=>{
  const strength=1.2*channel;
  return [(1-strength).toFixed(5),strength.toFixed(5),'0','0','0'].join(' ');
 });
 return {color,values:[...rows,'0 0 0 1 0'].join(' ')};
}
export function filamentSpool(label,hex,escapeHtml=value=>String(value)){
 const {color,values}=colorTone(hex),id='photo-spool-'+(++spoolId);
 const name=escapeHtml(String(label||''));
 return `<svg class="filament-spool photo-spool" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg"
   role="img" aria-label="Carrete de filamento ${name}" style="--filament-color:${color}">
   <defs>
    <filter id="${id}-tint" color-interpolation-filters="sRGB" x="-2%" y="-2%" width="104%" height="104%">
     <feColorMatrix type="matrix" values="${values}"/>
    </filter>
   </defs>
   <image href="${SPOOL_PHOTO}" x="0" y="0" width="128" height="128"
     preserveAspectRatio="xMidYMid meet" filter="url(#${id}-tint)"/>
  </svg>`;
}
