import test from 'node:test';
import assert from 'node:assert/strict';
import {NAME_FONTS,normalizeFonts,allowedFont,publicFonts,DEFAULT_FONT} from '../public/name-fonts.js';
import {serverFont} from '../server/name-fonts.js';
import {fitName} from '../public/name-relief.js';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction} from '../server/postgres-state.js';
import {createCustomRequest,listCustom} from '../server/custom-orders.js';
import {publicCatalog} from '../public/phase3-commercial.js';
import {requestThreeMF} from '../server/custom-3mf.js';

const sq=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
function setup(fonts){
  const data=createImportedState(makeDemoStore().snapshot());
  data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
  data.state.extras={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
  applyDatabaseAction(data,'set-energy',{averageWatts:160});
  applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
  applyDatabaseAction(data,'create-product',{code:'ESFERA-NOMBRE',name:'Esfera',price:4500,hours:1.5,colors:[{color:'Blanco',grams:11}],
    nameRelief:{enabled:true,silhouette:[[sq(-30,-5,41,5)]],template:{name:'x.3mf'},fonts}});
  applyDatabaseAction(data,'publish-product',{code:'ESFERA-NOMBRE',published:true});
  return data;
}
const req=(o={})=>({code:'ESFERA-NOMBRE',boleta:'No',tier:'normal',customer:'Ana Pérez',phone:'+56 9 1234 5678',items:[{name:'Juan Pablo',quantity:1}],...o});

test('normalizeFonts: fija por defecto; con 2 o más opciones el cliente elige',()=>{
  assert.deepEqual(normalizeFonts(undefined),{default:DEFAULT_FONT,choices:[]});
  assert.deepEqual(normalizeFonts({default:'lobster',choices:['lobster']}),{default:'lobster',choices:[]});
  assert.deepEqual(normalizeFonts({default:'lobster',choices:['pacifico','x','fredoka']}),{default:'lobster',choices:['lobster','pacifico','fredoka']});
  assert.equal(normalizeFonts({default:'inventada'}).default,DEFAULT_FONT);
});
test('allowedFont solo acepta las letras que el producto permite',()=>{
  const f={default:'pacifico',choices:['pacifico','lobster']};
  assert.equal(allowedFont(f,'lobster'),'lobster');assert.equal(allowedFont(f,'poppins'),'pacifico');
  assert.equal(allowedFont({default:'dancing',choices:[]},'lobster'),'dancing');
});
test('todas las fuentes cargan, tienen tildes y ñ, y dibujan un nombre',()=>{
  for(const f of NAME_FONTS){
    const font=serverFont(f.id);
    const r=fitName({font,silhouette:[[sq(-30,-5,41,5)]]},'Ñandú José',{baseMm:4,relieveMm:1,anclaAx:-24,anclaBx:36,zonaA:[-27,-14],zonaB:[30,40],centroY:0,busquedaY:3,contactoMinMm2:1.5,puenteAnchoMm:1,toleranciaUnionMm:.3,tamanoLetraMinMm:8,salidaMaxMm2:12});
    assert.ok(r.polygons.length>0,f.id);
  }
});
test('el catálogo público lista las letras, y la solicitud guarda la elegida',()=>{
  const data=setup({default:'pacifico',choices:['pacifico','lobster','poppins']});
  const item=publicCatalog(data).items[0];
  assert.deepEqual(item.custom.fonts.choices.map(x=>x.id),['pacifico','lobster','poppins']);
  assert.ok(!('file' in item.custom.fonts.choices[0]));
  createCustomRequest(data,req({items:[{name:'Ana',quantity:1,font:'lobster'},{name:'Luis',quantity:1,font:'inventada'}]}));
  const [a,b]=listCustom(data).requests.slice().sort((x,y)=>x.groupIndex-y.groupIndex);
  assert.equal(a.font,'lobster');assert.equal(b.font,'pacifico');
});
test('con letra fija, ignora lo que mande el cliente y el 3MF usa esa letra',async()=>{
  const data=setup({default:'dancing',choices:[]});
  createCustomRequest(data,req({items:[{name:'Ana',quantity:1,font:'lobster'}]}));
  const r=listCustom(data).requests[0];
  assert.equal(r.font,'dancing');
  const built=await requestThreeMF(data,r);
  assert.ok(built.bytes.length>500);
});
