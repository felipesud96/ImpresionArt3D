import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseFont,fitName,trianglesFromThreeMF,findUpFaces,bounds} from '../public/name-relief.js';
import {extrude,buildSurfaceThreeMF} from '../public/model-3mf.js';

const buf=readFileSync(new URL('../public/fonts/Pacifico-Regular.ttf',import.meta.url));
const font=parseFont(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const ring=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
const soup=m=>{const o=[];for(const i of m.t)o.push(m.v[3*i],m.v[3*i+1],m.v[3*i+2]);return o};
// Base de 80×50×6 con un hueco central (donde se apoya la figura) y una «figura» de 16×10×34 que sale del hueco.
const base=extrude([[ring(-40,-25,40,25),ring(-8,-5,8,5).reverse()]],0,6),figure=extrude([[ring(-8,-5,8,5)]],0,40);
const model=new Float32Array([...soup(base),...soup(figure)]);

test('encuentra la tapa plana de la base (sin el hueco de la figura) como superficie para el texto',()=>{
  const faces=findUpFaces(model);
  const top=faces.find(f=>Math.abs(f.z-6)<0.1);
  assert.ok(top,'debe detectar la tapa de la base a z=6');
  assert.ok(Math.abs(top.area-(80*50-16*10))<5,'área de la tapa '+top.area);
});

test('el texto se acomoda dentro de la superficie y el 3MF conserva el modelo original',async()=>{
  const face=findUpFaces(model).find(f=>Math.abs(f.z-6)<0.1);
  // zona libre delante de la figura: y entre -25 y -5
  const fit=fitName({font,silhouette:face.polygon},'Familia Pino',{anclaAx:-30,anclaBx:30,anclaAy:-12,zonaA:[-32,-24],zonaB:[22,32],superficieZ:6,busquedaY:0,salidaMaxMm2:2});
  assert.ok(fit.polygons.length);
  const b=bounds(fit.polygons);
  assert.ok(b.y1<-4.9,'el texto queda delante de la figura: '+b.y1);
  assert.ok(fit.contactoA>0&&fit.contactoB>0);
  const bytes=buildSurfaceThreeMF({tris:model,namePolygons:fit.polygons,z0:6,relieveMm:1,title:'Prueba'});
  const back=await trianglesFromThreeMF(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  assert.ok(back.length>model.length,'el archivo trae el modelo y el texto');
  let zmax=-Infinity;for(let i=2;i<back.length;i+=3)zmax=Math.max(zmax,back[i]);
  assert.ok(Math.abs(zmax-40)<1e-3,'la figura original sigue intacta (z máx 40)');
  const faces2=findUpFaces(back),textTop=faces2.find(f=>Math.abs(f.z-7)<0.1);
  assert.ok(textTop,'las letras quedan 1 mm sobre la base (z=7)');
});

test('superficieZ se valida y es opcional',async()=>{
  const {normalizeParams}=await import('../public/name-relief-params.js');
  assert.equal(normalizeParams({}).superficieZ,undefined);
  assert.equal(normalizeParams({superficieZ:6}).superficieZ,6);
  assert.throws(()=>normalizeParams({superficieZ:5000}),/superficieZ/);
});
