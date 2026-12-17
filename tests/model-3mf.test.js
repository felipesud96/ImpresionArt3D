import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildThreeMF,extrude} from '../public/model-3mf.js';
import {readZip,parseFont,fitName} from '../public/name-relief.js';

const sq=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
function volume(m){let s=0;for(let i=0;i<m.t.length;i+=3){const [a,b,c]=[0,1,2].map(k=>m.t[i+k]*3);
  const p=m.v,ax=p[a],ay=p[a+1],az=p[a+2],bx=p[b],by=p[b+1],bz=p[b+2],cx=p[c],cy=p[c+1],cz=p[c+2];
  s+=(ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx))/6}return s}
function edgesBalanced(m){
  const e=new Map(),key=(a,b)=>{const pa=[0,1,2].map(k=>m.v[a*3+k].toFixed(4)).join(','),pb=[0,1,2].map(k=>m.v[b*3+k].toFixed(4)).join(',');return pa+'>'+pb};
  for(let i=0;i<m.t.length;i+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){const k=key(m.t[i+a],m.t[i+(b)]);e.set(k,(e.get(k)||0)+1)}
  for(const [k,n] of e){const [a,b]=k.split('>');if(n!==(e.get(b+'>'+a)||0))return false}return true;
}
test('prisma con hueco: volumen correcto y malla cerrada',()=>{
  const m=extrude([[sq(0,0,10,10),[[2,2],[2,8],[8,8],[8,2],[2,2]]]],0,4);
  assert.ok(Math.abs(volume(m)-(100-36)*4)<1e-6,String(volume(m)));
  assert.ok(edgesBalanced(m));
});
test('el 3MF generado se puede leer y tiene dos mallas cerradas',async()=>{
  const buf=readFileSync(new URL('../public/fonts/Pacifico-Regular.ttf',import.meta.url));
  const font=parseFont(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
  const silhouette=[[sq(-30,-12,41,-8),sq(-30,-12,-16,8)].map(r=>r),[sq(31,-12,41,6)]].map(p=>p);
  const fit=fitName({font,silhouette:[[sq(-30,-12,41,-8)],[sq(-30,-12,-16,8)],[sq(31,-12,41,6)],[sq(-30,10,41,14)]]},'Ana');
  const bytes=buildThreeMF({silhouette:[[sq(-30,-12,41,14)]],namePolygons:fit.polygons,baseMm:4,relieveMm:1});
  const zip=await readZip(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  assert.deepEqual(zip.names.sort(),['3D/3dmodel.model','[Content_Types].xml','_rels/.rels']);
  const xml=await zip.text('3D/3dmodel.model');
  assert.match(xml,/unit="millimeter"/);
  const zs=[...xml.matchAll(/ z="([-\d.]+)"/g)].map(m=>+m[1]);
  assert.equal(Math.min(...zs),0);assert.equal(Math.max(...zs),5);
  assert.equal((xml.match(/<object /g)||[]).length,3);
  const m=extrude(fit.polygons,0,5);assert.ok(volume(m)>0&&edgesBalanced(m));
});
test('exige adorno y nombre',()=>{
  assert.throws(()=>buildThreeMF({silhouette:[],namePolygons:[],baseMm:4,relieveMm:1}),/Falta/);
});
