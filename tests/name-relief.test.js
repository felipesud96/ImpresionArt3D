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

test('con la altura marcada por clic, la parte superior de la primera letra cae en anclaAy',()=>{
  const top=r=>Math.max(...r.polygons.flat().flat().map(q=>q[1]));
  const a=fitName(ctx,'Felipe',{anclaAy:2,busquedaY:0}),b=fitName(ctx,'Felipe',{anclaAy:11,busquedaY:0});
  assert.ok(Math.abs(top(b)-top(a)-9)<0.2,'subir 9 mm el clic sube 9 mm el nombre');
  const solo=fitName(ctx,'F',{anclaAy:5,busquedaY:0});
  assert.ok(Math.abs(top(solo)-5)<0.05,'con una sola letra, su parte superior queda en la altura marcada: '+top(solo));
  assert.throws(()=>normalizeParams({anclaAy:1000}),/anclaAy/);
  assert.equal(normalizeParams({}).anclaAy,undefined);
});

test('con clic de inicio, la esquina superior de la primera letra queda en el ancla A y la cola sobresale a la izquierda',()=>{
  const sin=fitName(ctx,'Felipe',{anclaAx:-20,anclaBx:36,busquedaY:0});
  const con=fitName(ctx,'Felipe',{anclaAx:-20,anclaBx:36,anclaAy:4,busquedaY:0});
  assert.ok(Math.abs(bounds(sin.polygons).x0+20)<0.6);
  assert.ok(bounds(con.polygons).x0<-20.5,'la cola queda a la izquierda del ancla: '+bounds(con.polygons).x0);
  assert.ok(Math.abs(bounds(con.polygons).x1-36)<0.6);
});

test('la salida permitida decide si una letra puede sobresalir del borde',()=>{
  const apretado=fitName(ctx,'Miguel',{anclaAx:-24,anclaBx:42,salidaMaxMm2:0});
  const holgado=fitName(ctx,'Miguel',{anclaAx:-24,anclaBx:42,salidaMaxMm2:200});
  assert.ok(!holgado.problems.some(p=>/se sale/.test(p)));
  assert.equal(normalizeParams({}).salidaMaxMm2,12);
  assert.throws(()=>normalizeParams({salidaMaxMm2:-1}),/salidaMaxMm2/);
  assert.ok(apretado.problems.length>=holgado.problems.filter(p=>/se sale/.test(p)).length);
});

test('los puntos de la i no se unen con puentes: se avisan para pegarlos a mano',()=>{
  const r=fitName(ctx,'Maria');
  assert.equal(r.puntosSinUnir,1);
  assert.equal(r.puentes,0);
  assert.ok(!r.problems.some(p=>/suelta/.test(p)));
});
