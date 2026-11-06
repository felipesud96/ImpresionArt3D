// Paleta automática del inventario; los nombres comerciales siguen siendo libres.
export const FILAMENT_PALETTE=[
 {name:'Negro',hex:'#252a31'},{name:'Blanco',hex:'#f4f5f2'},
 {name:'Gris',hex:'#9ca4ad'},{name:'Plata',hex:'#c0c6cf'},
 {name:'Rojo',hex:'#ed5860'},{name:'Naranja',hex:'#f6a045'},
 {name:'Amarillo',hex:'#ffd34c'},{name:'Dorado',hex:'#d9b35e'},
 {name:'Verde',hex:'#36ae79'},{name:'Azul',hex:'#4293e8'},
 {name:'Celeste',hex:'#8bc5e8'},{name:'Turquesa',hex:'#3db9b6'},
 {name:'Rosado',hex:'#ee98bb'},{name:'Morado',hex:'#9c7fcd'},
 {name:'Café',hex:'#a16c4c'}
];
export const DEFAULT_FILAMENT_HEX='#a7b5c2';
const normalize=v=>String(v||'').toLocaleLowerCase('es-CL').normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const variants=[
 ['azul petroleo','#187c91'],['azul marino','#27466e'],['azul rey','#2354ae'],
 ['azul oscuro','#355f96'],['azul pastel','#a4c9ea'],
 ['verde menta','#83c9ad'],['verde militar','#667d4a'],['verde oscuro','#397757'],
 ['verde lima','#a6c84c'],['verde oliva','#718d50'],
 ['rojo vino','#843f55'],['rojo oscuro','#9e333a'],
 ['rosa pastel','#f5bdd0'],['rosado pastel','#f5bdd0'],
 ['gris oscuro','#535b68'],['gris claro','#c2c9d2'],
 ['amarillo brillante','#ffdc42'],['amarillo pastel','#ffe69b'],
 ['cobre','#b77d54'],['bronce','#ac8052'],['dorado','#d9b35e'],['oro','#d9b35e'],
 ['plateado','#c0c6cf'],['plata','#c0c6cf'],
 ['fucsia','#dc55a4'],['magenta','#d64b9b'],['turquesa','#3db9b6'],
 ['celeste','#8bc5e8'],['cian','#38bfd8'],
 ['violeta','#9c7fcd'],['morado','#9c7fcd'],['purpura','#9c7fcd'],['lila','#b5a0df'],
 ['rosado','#ee98bb'],['rosa','#ee98bb'],['pink','#ee98bb'],
 ['marron','#a16c4c'],['cafe','#a16c4c'],['chocolate','#8b5b43'],
 ['beige','#d5c3a7'],['crema','#eee0ba'],
 ['blanco','#f4f5f2'],['white','#f4f5f2'],
 ['negro','#252a31'],['black','#252a31'],
 ['amarillo','#ffd34c'],['yellow','#ffd34c'],
 ['naranja','#f6a045'],['orange','#f6a045'],
 ['rojo','#ed5860'],['red','#ed5860'],
 ['verde','#36ae79'],['green','#36ae79'],
 ['azul','#4293e8'],['blue','#4293e8'],
 ['gris','#9ca4ad'],['gray','#9ca4ad'],['grey','#9ca4ad'],
 ['transparente','#e2edf4'],['clear','#e2edf4'],
];
export const validFilamentHex=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
export function suggestFilamentColor(name){
 const words=' '+normalize(name)+' ';
 for(const [key,hex] of variants)if(words.includes(' '+key+' '))return {hex,recognized:true};
 return {hex:DEFAULT_FILAMENT_HEX,recognized:false};
}
export function displayFilamentHex(color,storedHex=''){
 return validFilamentHex(storedHex)?storedHex.toLowerCase():suggestFilamentColor(color).hex;
}

/** Los grupos organizan tonos visuales. El acabado se selecciona por separado. */
export const FILAMENT_COLOR_GROUPS=[
 {id:'basicos',label:'Básicos',colors:FILAMENT_PALETTE},
 {id:'pasteles',label:'Pasteles',colors:[
  {name:'Rosa pastel',hex:'#f5bdd0'},{name:'Azul pastel',hex:'#a4c9ea'},
  {name:'Verde menta',hex:'#a4d9c3'},{name:'Lavanda pastel',hex:'#c7b7ec'},
  {name:'Amarillo pastel',hex:'#ffe69b'},{name:'Durazno pastel',hex:'#f8c9aa'},
  {name:'Lila suave',hex:'#d4c1ef'},{name:'Celeste pastel',hex:'#c1e4f2'}]},
 {id:'intensos',label:'Intensos',colors:[
  {name:'Azul intenso',hex:'#145bd2'},{name:'Rojo intenso',hex:'#da2638'},
  {name:'Verde esmeralda',hex:'#13925e'},{name:'Naranja vivo',hex:'#f56b19'},
  {name:'Morado intenso',hex:'#7431b8'},{name:'Rosa fuerte',hex:'#dc4590'},
  {name:'Turquesa intenso',hex:'#00a7b2'},{name:'Amarillo vivo',hex:'#f3c800'}]},
 {id:'neon',label:'Neón',colors:[
  {name:'Verde neón',hex:'#a6fa31'},{name:'Amarillo neón',hex:'#f4ff36'},
  {name:'Rosa neón',hex:'#ff3fb0'},{name:'Naranja neón',hex:'#ff7018'},
  {name:'Azul eléctrico',hex:'#2f74fa'},{name:'Violeta neón',hex:'#ad4dff'}]},
 {id:'metalizados',label:'Metalizados',colors:[
  {name:'Oro',hex:'#d9b35e'},{name:'Cobre',hex:'#b77d54'},
  {name:'Plata',hex:'#c0c6cf'},{name:'Bronce',hex:'#ac8052'},
  {name:'Oro rosa',hex:'#ca9488'},{name:'Acero',hex:'#8793a5'}]}
];
export const FILAMENT_FINISHES=[
 {id:'normal',label:'Normal'},
 {id:'mate',label:'Mate'},
 {id:'brillante',label:'Brillante'},
 {id:'seda',label:'Seda / Silk'},
 {id:'metalizado',label:'Metalizado'},
 {id:'transparente',label:'Transparente'}
];
export const validFilamentFinish=value=>FILAMENT_FINISHES.some(x=>x.id===value);
export const validFilamentPalette=value=>FILAMENT_COLOR_GROUPS.some(x=>x.id===value);
export function suggestFilamentFinish(name){
 const text=normalize(name);
 if(/\bsilk\b|\bseda\b/.test(text))return 'seda';
 if(/\bmate\b|\bmatte\b/.test(text))return 'mate';
 if(/\bmetalizado\b|\bmetallico\b|\bmetallic\b/.test(text))return 'metalizado';
 if(/\bbrillante\b|\bglossy\b/.test(text))return 'brillante';
 if(/\btransparente\b|\bclear\b/.test(text))return 'transparente';
 return 'normal';
}
