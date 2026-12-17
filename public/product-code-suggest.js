// Propone un código de producto a partir del nombre: «Esfera navideña» → ESFERA-NAVIDENA.
// Respeta las reglas del servidor (2–42 caracteres: letras, números, guion y guion bajo) y evita repetidos.
const MAX_BASE=30;
export function productCodeFromName(name,existingCodes=[]){
  const base=String(name||'')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,MAX_BASE).replace(/-+$/,'');
  if(base.length<2)return '';
  const taken=new Set(existingCodes.map(c=>String(c).toUpperCase()));
  if(!taken.has(base))return base;
  for(let n=2;n<1000;n++){
    const candidate=`${base}-${n}`;
    if(!taken.has(candidate))return candidate;
  }
  return '';
}
