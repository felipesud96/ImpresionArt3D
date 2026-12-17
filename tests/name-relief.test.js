import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseFont,fitName,normalizeParams,previewSvg,area,bounds} from '../public/name-relief.js';

const buf=readFileSync(new URL('../public/fonts/Pacifico-Regular.ttf',import.meta.url));
const font=parseFont(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const rect=(x0,y0,x1,y1)=>[[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]];
// Adorno sintético: hoja a la izquierda, aro a la derecha y un marco que los une por abajo.
const silhouette=[rect(-30,-12,41,-8),rect(-30,-12,-16,8),rect(31,-12,41,6),rect(-30,10,41,14)];
const ctx={font,silhouette};

test('normalizeParams valida rangos y anclas',()=>{
  assert.equal(normalizeParams().relieveMm,1);
  assert.throws(()=>normalizeParams({baseMm:-1}),/baseMm/);
  assert.throws(()=>normalizeParams({anclaAx:10,anclaBx:12}),/ancla B/);
  assert.throws(()=>normalizeParams({zonaA:[5,1]}),/zonaA/);
});
test('el nombre se estira de ancla A a ancla B, sin límite de tamaño',()=>{
  for(const name of ['Ana','JuanPablo','Bo']){
    const r=fitName(ctx,name);
    const b=bounds(r.polygons);
    assert.ok(Math.abs(b.x0-r.params.anclaAx)<0.6,name+' x0 '+b.x0);
    assert.ok(b.x1>=r.params.anclaBx-0.6,name+' x1 '+b.x1);
    assert.ok(r.emMm>0);
  }
  assert.ok(fitName(ctx,'Bo').emMm>fitName(ctx,'JuanPablo').emMm);
});
test('un nombre largo avisa si las letras quedan muy chicas, uno corto no',()=>{
  const largo=fitName(ctx,'Maria de los Angeles Fernandez');
  assert.ok(largo.problems.some(p=>/muy largo/.test(p)));
  assert.ok(!fitName(ctx,'Ana').problems.some(p=>/muy largo/.test(p)));
});
test('las piezas sueltas (punto de la i) se unen con puentes',()=>{
  const r=fitName(ctx,'Emilio');
  assert.ok(r.puentes>=0);
  assert.ok(!r.problems.some(p=>/suelta/.test(p)),r.problems.join('|'));
});
test('nombre vacío y vista previa',()=>{
  assert.equal(fitName(ctx,'  ').ok,false);
  const svg=previewSvg({silhouette,result:fitName(ctx,'Ana')});
  assert.match(svg,/^<svg/);
});
test('sin contacto con la hoja se informa',()=>{
  const lejos=[rect(100,100,110,110)];
  const r=fitName({font,silhouette:lejos},'Ana');
  assert.equal(r.ok,false);
  assert.ok(r.problems.length>0);
});
test('la altura (grosor) del nombre es siempre base + relieve, sin importar el largo del nombre',()=>{
  for(const n of ['Bo','Ana','JuanPablo','Maria de los Angeles'])assert.equal(fitName(ctx,n).alturaTotalMm,5);
  assert.equal(fitName(ctx,'Bo',{baseMm:4,relieveMm:1.5}).alturaTotalMm,5.5);
});

test('con alturas marcadas por clic, el extremo izquierdo cae en anclaAy y el derecho en anclaBy',()=>{
  const low=fitName(ctx,'Felipe',{anclaAy:-5,anclaBy:-5,busquedaY:0});
  const high=fitName(ctx,'Felipe',{anclaAy:4,anclaBy:4,busquedaY:0});
  const leftY=r=>r.polygons.flat().flat().reduce((m,q)=>q[0]<m[0]?q:m)[1];
  const rightY=r=>r.polygons.flat().flat().reduce((m,q)=>q[0]>m[0]?q:m)[1];
  assert.ok(Math.abs(leftY(low)-rightY(low))<6);                          // al promediar, queda entre ambos extremos
  assert.ok(Math.abs(leftY(high)-leftY(low)-9)<0.2,'subir 9 mm los clics sube 9 mm el nombre');
  assert.throws(()=>normalizeParams({anclaAy:1000}),/anclaAy/);
  assert.equal(normalizeParams({}).anclaAy,undefined);
});
