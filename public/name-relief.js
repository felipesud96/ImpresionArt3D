// Motor del «nombre en relieve»: toma el nombre del cliente, lo estira entre dos puntos de anclaje
// (A: apoyado en una hoja, B: entrando en el aro) y comprueba que quede firme.
// Código sin DOM: corre igual en el navegador (vista previa) y en Node (tests).
//
// Convenciones: todas las medidas están en milímetros, con Y hacia arriba, en el marco de coordenadas
// del objeto dentro del 3MF (el mismo que muestra Creality Print al seleccionar el adorno).
import opentype from './vendor/opentype.js';
import polygonClipping from './vendor/polygon-clipping.js';

export {DEFAULT_PARAMS,PARAM_LIMITS,normalizeParams,normalizeNameRelief} from './name-relief-params.js';
import {DEFAULT_PARAMS,normalizeParams} from './name-relief-params.js';

// ---------------------------------------------------------------- geometría básica
const closeRing=r=>{const a=r[0],b=r[r.length-1];return (a[0]===b[0]&&a[1]===b[1])?r:[...r,[a[0],a[1]]]};
const signedArea=r=>{let s=0;for(let i=0,n=r.length;i<n;i++){const [x1,y1]=r[i],[x2,y2]=r[(i+1)%n];s+=x1*y2-x2*y1}return s/2};
const ringArea=r=>Math.abs(signedArea(r));
export const area=mp=>mp.reduce((a,poly)=>a+Math.abs(ringArea(poly[0]))-poly.slice(1).reduce((b,h)=>b+ringArea(h),0),0);
const safe=(fn,...args)=>{try{return fn(...args)}catch{return []}};
export const union=(...g)=>g.filter(x=>x&&x.length).length?safe(polygonClipping.union,...g.filter(x=>x&&x.length)):[];
export const intersection=(a,b)=>(a.length&&b.length)?safe(polygonClipping.intersection,a,b):[];
export const difference=(a,b)=>a.length?(b.length?safe(polygonClipping.difference,a,b):a):[];
const box=(x0,y0,x1,y1)=>[[[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]]];
export function bounds(mp){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const poly of mp)for(const [x,y] of poly[0]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  return mp.length?{x0,y0,x1,y1,w:x1-x0,h:y1-y0}:null;
}
const mapPts=(mp,fn)=>mp.map(poly=>poly.map(ring=>ring.map(([x,y])=>fn(x,y))));
const translate=(mp,dx,dy)=>mapPts(mp,(x,y)=>[x+dx,y+dy]);
const scaleAbout0=(mp,s)=>mapPts(mp,(x,y)=>[x*s,y*s]);

function convexHull(points){
  const pts=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lower=[];for(const p of pts){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p)}
  const upper=[];for(const p of pts.reverse()){while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p)}
  return [...lower.slice(0,-1),...upper.slice(0,-1)];
}
const hullOf=mp=>{const h=convexHull(mp.flatMap(p=>p[0]));return h.length>=3?[[closeRing(h)]]:[]};

function segDist(px,py,ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
  let t=l2?((px-ax)*dx+(py-ay)*dy)/l2:0;t=Math.max(0,Math.min(1,t));
  const qx=ax+t*dx,qy=ay+t*dy;return {d:Math.hypot(px-qx,py-qy),qx,qy};
}
function segmentsOf(mp,near){
  const out=[];
  for(const poly of mp)for(const ring of poly)for(let i=0;i<ring.length-1;i++){
    const a=ring[i],b=ring[i+1];
    if(near&&(Math.max(a[0],b[0])<near.x0||Math.min(a[0],b[0])>near.x1||Math.max(a[1],b[1])<near.y0||Math.min(a[1],b[1])>near.y1))continue;
    out.push([a[0],a[1],b[0],b[1]]);
  }
  return out;
}
const pad=(b,m)=>({x0:b.x0-m,y0:b.y0-m,x1:b.x1+m,y1:b.y1+m});
// Distancia mínima entre una pieza (polígono) y un conjunto de polígonos, con los dos puntos más cercanos.
function nearest(piece,target){
  const pb=bounds([piece]);let best={d:Infinity};
  for(const margin of [4,12,40,1e9]){                       // amplía la búsqueda solo si no hay nada cerca
    const segs=segmentsOf(target,pad(pb,margin));
    if(!segs.length)continue;
    for(const ring of piece)for(const [x,y] of ring)for(const [ax,ay,bx,by] of segs){
      const r=segDist(x,y,ax,ay,bx,by);if(r.d<best.d)best={d:r.d,p:[x,y],q:[r.qx,r.qy]};
    }
    const mine=segmentsOf([piece],null),tv=target.flatMap(poly=>poly.flatMap(r=>r));
    for(const [x,y] of tv){
      if(x<pb.x0-margin||x>pb.x1+margin||y<pb.y0-margin||y>pb.y1+margin)continue;
      for(const [ax,ay,bx,by] of mine){const r=segDist(x,y,ax,ay,bx,by);if(r.d<best.d)best={d:r.d,p:[r.qx,r.qy],q:[x,y]}}
    }
    if(best.d<=margin)break;
  }
  return best;
}
const barBetween=(p,q,w)=>{                                 // rectángulo de ancho w con cabos cuadrados (se solapa con ambas piezas)
  const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy)||1e-6,ux=dx/L,uy=dy/L,nx=-uy*w/2,ny=ux*w/2,e=w/2;
  const a=[p[0]-ux*e,p[1]-uy*e],b=[q[0]+ux*e,q[1]+uy*e];
  return [[closeRing([[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]])]];
};

// ---------------------------------------------------------------- texto → polígonos
export function parseFont(arrayBuffer){return opentype.parse(arrayBuffer)}

function flattenPath(commands){
  const contours=[];let cur=[],pos=[0,0];
  const flush=()=>{if(cur.length>=3)contours.push(cur);cur=[]};
  for(const c of commands){
    if(c.type==='M'){flush();cur=[[c.x,-c.y]];pos=[c.x,c.y]}
    else if(c.type==='L'){cur.push([c.x,-c.y]);pos=[c.x,c.y]}
    else if(c.type==='Q'){for(let i=1;i<=8;i++){const t=i/8,u=1-t;cur.push([u*u*pos[0]+2*u*t*c.x1+t*t*c.x,-(u*u*pos[1]+2*u*t*c.y1+t*t*c.y)])}pos=[c.x,c.y]}
    else if(c.type==='C'){for(let i=1;i<=10;i++){const t=i/10,u=1-t;cur.push([u**3*pos[0]+3*u*u*t*c.x1+3*u*t*t*c.x2+t**3*c.x,-(u**3*pos[1]+3*u*u*t*c.y1+3*u*t*t*c.y2+t**3*c.y)])}pos=[c.x,c.y]}
    else if(c.type==='Z')flush();
  }
  flush();return contours;
}
function glyphShape(contours){
  if(!contours.length)return [];
  const areas=contours.map(signedArea);
  const outerSign=Math.sign(areas[areas.indexOf(areas.reduce((m,a)=>Math.abs(a)>Math.abs(m)?a:m,0))])||-1; // el contorno mayor siempre es exterior
  const outers=[],holes=[];
  contours.forEach((c,i)=>{(Math.sign(areas[i])===outerSign?outers:holes).push([[closeRing(c)]])});
  const o=union(...outers);return holes.length?difference(o,union(...holes)):o;
}
// Forma del texto en «em» (1 = tamaño de la fuente), Y hacia arriba, con kerning.
export function textShape(font,text){return textParts(font,text).shape}
// Además de la forma completa, devuelve la primera letra (para ubicar su parte superior).
export function textParts(font,text){
  const size=1000,parts=[];
  font.forEachGlyph(String(text),0,0,size,{kerning:true},(glyph,x,y,fs)=>{
    const g=glyphShape(flattenPath(glyph.getPath(x,y,fs).commands));
    if(g.length)parts.push(g);
  });
  return {shape:scaleAbout0(union(...parts),1/size),first:parts.length?scaleAbout0(parts[0],1/size):[]};
}

// ---------------------------------------------------------------- ajuste entre anclajes
export function fitName(ctx,rawName,rawParams){
  const P=normalizeParams(rawParams),name=String(rawName??'').trim();
  const problems=[];
  if(!name)return {ok:false,problems:['Escribe un nombre.'],polygons:[],bridges:[],params:P};
  const {shape,first}=textParts(ctx.font,name),b0=bounds(shape);
  if(!b0||b0.w<=0)return {ok:false,problems:['El nombre no tiene letras que dibujar.'],polygons:[],bridges:[],params:P};
  // Con el clic de inicio por altura, la referencia es la esquina superior izquierda de la primera letra (no su cola).
  const fb=first.length?bounds(first):null;
  let refX=b0.x0;
  if(P.anclaAy!==undefined&&fb){
    const cut=fb.y1-0.15*fb.h;let m=Infinity;
    for(const ring of first.flat())for(const q of ring)if(q[1]>=cut&&q[0]<m)m=q[0];
    if(Number.isFinite(m))refX=m;
  }
  const s=(P.anclaBx-P.anclaAx)/(b0.x1-refX);               // mm por em: estira el nombre de A a B
  const base=translate(scaleAbout0(shape,s),P.anclaAx-refX*s,0);
  const bb=bounds(base),sil=ctx.silhouette;
  const zoneA=(z)=>box(z[0],-1e3,z[1],1e3);
  const siluA=intersection(sil,zoneA(P.zonaA)),siluB=intersection(sil,zoneA(P.zonaB));
  const textA=intersection(base,box(P.zonaA[0],-1e3,P.zonaA[1],1e3)),textB=intersection(base,box(P.zonaB[0],-1e3,P.zonaB[1],1e3));
  // Con la altura marcada por clic, la parte superior de la primera letra cae en anclaAy; si no, el nombre se centra en centroY.
  const firstTop=first.length?bounds(translate(scaleAbout0(first,s),P.anclaAx-refX*s,0)).y1:bb.y1;
  const y0=P.anclaAy!==undefined?P.anclaAy-firstTop:P.centroY-(bb.y0+bb.y1)/2;
  let best=null;
  for(let dy=-P.busquedaY;dy<=P.busquedaY+1e-9;dy+=0.25){
    const a=area(intersection(translate(textA,0,y0+dy),siluA)),c=area(intersection(translate(textB,0,y0+dy),siluB));
    const score=Math.min(a/Math.max(P.contactoMinMm2,1e-6),c/Math.max(P.contactoMinMm2,1e-6),3)-0.02*Math.abs(dy);
    if(!best||score>best.score)best={score,dy,a,c};
  }
  let g=translate(base,0,y0+best.dy);
  // ---- unir con puentes lo que no quede conectado al adorno
  const tol=P.toleranciaUnionMm,bridges=[];
  const analyse=poly=>{                                     // qué piezas están conectadas (directa o indirectamente) al adorno
    const touches=(c,t)=>nearest(c,t).d<=tol||area(intersection([c],t))>1e-6;
    const attached=poly.filter(c=>touches(c,sil));
    let grew=true;
    while(grew){grew=false;for(const c of poly){if(attached.includes(c))continue;
      if(attached.some(a=>touches(c,[a]))){attached.push(c);grew=true}}}
    return {attached,loose:poly.filter(c=>!attached.includes(c))};
  };
  const totalArea=Math.max(area(g),1e-6),isDot=c=>area([c])<0.06*totalArea;
  for(let guard=0;guard<16;guard++){
    const {attached,loose:allLoose}=analyse(g);
    const loose=allLoose.filter(c=>!isDot(c));                // puntos de la i y tildes: no se unen, se pegan a mano
    if(!loose.length)break;
    let pick=null;
    for(const c of loose){
      const toText=attached.length?nearest(c,attached):{d:Infinity},toFrame=nearest(c,sil);
      const use=toText.d<=toFrame.d+2?toText:toFrame;
      if(!pick||use.d<pick.d)pick={...use};
    }
    if(!pick||!pick.p){problems.push('No se pudo unir una pieza suelta.');break}
    const bar=barBetween(pick.p,pick.q,P.puenteAnchoMm);bridges.push(bar);g=union(g,bar);
  }
  // ---- validaciones
  const em=s,gb=bounds(g);
  const comps=g.length;
  const after=analyse(g).loose,stillLoose=after.filter(c=>!isDot(c)).length,puntosSinUnir=after.filter(isDot).length;
  if(best.a<P.contactoMinMm2)problems.push(`La primera letra no se apoya en la hoja (${best.a.toFixed(1)} mm², mínimo ${P.contactoMinMm2}).`);
  if(best.c<P.contactoMinMm2)problems.push(`La última letra no llega al aro (${best.c.toFixed(1)} mm², mínimo ${P.contactoMinMm2}).`);
  if(em<P.tamanoLetraMinMm)problems.push(`Nombre muy largo: letras de ${em.toFixed(1)} mm (mínimo ${P.tamanoLetraMinMm}).`);
  const fuera=area(difference(g,P.superficieZ!==undefined?sil:hullOf(sil)));       // sobre una superficie, el texto debe quedar dentro de ella
  if(fuera>P.salidaMaxMm2)problems.push(`El nombre se sale del adorno (${fuera.toFixed(1)} mm²; se permiten hasta ${P.salidaMaxMm2} mm²).`);
  if(stillLoose)problems.push(`${stillLoose} pieza(s) suelta(s).`);
  // «hard»: fallas que impiden imprimir (no se apoya de verdad o quedan piezas sueltas). Lo milimétrico no cuenta.
  const hard=best.a<P.contactoMinMm2*0.5||best.c<P.contactoMinMm2*0.5||stillLoose>0;
  return {ok:problems.length===0,hard,problems,polygons:g,bridges,params:P,name,
    emMm:em,widthMm:gb.w,heightMm:gb.h,contactoA:best.a,contactoB:best.c,desplazamientoY:best.dy,piezas:comps,puentes:bridges.length,puntosSinUnir,
    alturaTotalMm:P.baseMm+P.relieveMm};
}

// ---------------------------------------------------------------- silueta del adorno desde un 3MF
async function inflateRaw(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function readZip(arrayBuffer){
  const u8=new Uint8Array(arrayBuffer),dv=new DataView(arrayBuffer);
  let eocd=-1;for(let i=u8.length-22;i>=Math.max(0,u8.length-65557);i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}}
  if(eocd<0)throw new Error('El archivo no es un 3MF válido (no es un ZIP).');
  const count=dv.getUint16(eocd+10,true);let p=dv.getUint32(eocd+16,true);
  const files=new Map(),td=new TextDecoder();
  for(let i=0;i<count;i++){
    if(dv.getUint32(p,true)!==0x02014b50)throw new Error('El 3MF está dañado.');
    const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nlen=dv.getUint16(p+28,true),elen=dv.getUint16(p+30,true),clen=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=td.decode(u8.subarray(p+46,p+46+nlen));
    const lh=off,lnlen=dv.getUint16(lh+26,true),lelen=dv.getUint16(lh+28,true),start=lh+30+lnlen+lelen;
    files.set(name,{method,data:u8.subarray(start,start+csize)});
    p+=46+nlen+elen+clen;
  }
  return {async text(name){
    const f=files.get(name.replace(/^\//,''));if(!f)return null;
    const raw=f.method===0?f.data:f.method===8?await inflateRaw(f.data):null;
    if(!raw)throw new Error('El 3MF usa una compresión no admitida.');return td.decode(raw)},names:[...files.keys()]};
}
const num=s=>s.trim().split(/\s+/).map(Number);
const applyT=(m,x,y,z)=>m?[x*m[0]+y*m[3]+z*m[6]+m[9],x*m[1]+y*m[4]+z*m[7]+m[10],x*m[2]+y*m[5]+z*m[8]+m[11]]:[x,y,z];
function meshes(xml){
  const out=new Map();
  for(const m of xml.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)){
    const id=/\bid="(\d+)"/.exec(m[1])?.[1];if(!id)continue;
    const body=m[2],mesh=/<mesh>([\s\S]*?)<\/mesh>/.exec(body);
    const comps=[...body.matchAll(/<component\b([^>]*)\/?>/g)].map(c=>({path:/p:path="([^"]+)"/.exec(c[1])?.[1]||null,id:/objectid="(\d+)"/.exec(c[1])?.[1],t:/transform="([^"]+)"/.exec(c[1])?num(/transform="([^"]+)"/.exec(c[1])[1]):null}));
    let v=null,f=null;
    if(mesh){
      v=[...mesh[1].matchAll(/<vertex x="([-\d.eE+]+)" y="([-\d.eE+]+)" z="([-\d.eE+]+)"/g)].map(a=>[+a[1],+a[2],+a[3]]);
      f=[...mesh[1].matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)].map(a=>[+a[1],+a[2],+a[3]]);
    }
    out.set(id,{v,f,comps});
  }
  return out;
}
function dp(ring,eps){                                       // Douglas–Peucker, para guardar la silueta liviana
  if(ring.length<=4)return ring;
  const keep=new Uint8Array(ring.length);keep[0]=keep[ring.length-1]=1;const st=[[0,ring.length-1]];
  while(st.length){const [a,b]=st.pop();let md=0,mi=-1;
    for(let i=a+1;i<b;i++){const d=segDist(ring[i][0],ring[i][1],ring[a][0],ring[a][1],ring[b][0],ring[b][1]).d;if(d>md){md=d;mi=i}}
    if(md>eps&&mi>0){keep[mi]=1;st.push([a,mi],[mi,b])}}
  return ring.filter((_,i)=>keep[i]);
}
export const simplifyMP=(mp,eps=0.02)=>mp.map(poly=>poly.map(r=>closeRing(dp(r.slice(0,-1).concat([r.at(-1)]),eps))).filter(r=>r.length>=4)).filter(p=>p.length);
const roundMP=(mp,d=2)=>mapPts(mp,(x,y)=>[+x.toFixed(d),+y.toFixed(d)]);

// Devuelve la silueta (corte a media altura del adorno, sin el texto del proyecto) y su grosor.
export async function silhouetteFromThreeMF(arrayBuffer,{simplify=0.03}={}){
  const zip=await readZip(arrayBuffer);
  const main=await zip.text('3D/3dmodel.model');if(!main)throw new Error('El 3MF no contiene 3D/3dmodel.model.');
  const settings=(await zip.text('Metadata/model_settings.config'))||'';
  const textParts=new Set([...settings.matchAll(/<part\b[^>]*\bid="(\d+)"[^>]*>([\s\S]*?)<\/part>/g)].filter(m=>/slic3rpe:text\b/.test(m[2])).map(m=>m[1]));
  const objs=meshes(main),item=/<build[\s\S]*?<item\b[^>]*objectid="(\d+)"/.exec(main)?.[1];
  if(!item||!objs.has(item))throw new Error('El 3MF no tiene un objeto para imprimir.');
  const tris=[];let zmin=Infinity,zmax=-Infinity,ignored=0;
  const cache=new Map();
  const load=async path=>{if(!cache.has(path)){const x=await zip.text(path);cache.set(path,x?meshes(x):new Map())}return cache.get(path)};
  const root=objs.get(item);
  const sources=root.comps.length?root.comps:[{path:null,id:item,t:null}];
  for(const c of sources){
    if(textParts.has(c.id)&&root.comps.length){ignored++;continue}
    const o=(c.path?await load(c.path):objs).get(c.id);if(!o?.v)continue;
    const V=o.v.map(([x,y,z])=>applyT(c.t,x,y,z));
    for(const v of V){if(v[2]<zmin)zmin=v[2];if(v[2]>zmax)zmax=v[2]}
    for(const f of o.f)tris.push([V[f[0]],V[f[1]],V[f[2]]]);
  }
  if(!tris.length)throw new Error('No se encontró la geometría del adorno en el 3MF.');
  const z0=(zmin+zmax)/2,segs=[];
  for(const [a,b,c] of tris){
    const pts=[];
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      if((p[2]-z0)*(q[2]-z0)<0){const t=(z0-p[2])/(q[2]-p[2]);pts.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])])}
    }
    if(pts.length===2)segs.push(pts);
  }
  const key=([x,y])=>Math.round(x*1e4)+','+Math.round(y*1e4),adj=new Map();
  segs.forEach((s,i)=>{for(const p of s){const k=key(p);(adj.get(k)||adj.set(k,[]).get(k)).push(i)}});
  const used=new Uint8Array(segs.length),rings=[];
  for(let i=0;i<segs.length;i++){
    if(used[i])continue;used[i]=1;const ring=[segs[i][0],segs[i][1]];let end=key(ring[1]);
    for(let guard=0;guard<segs.length;guard++){
      const next=(adj.get(end)||[]).find(j=>!used[j]);if(next===undefined)break;
      used[next]=1;const s=segs[next],a=key(s[0]);const p=a===end?s[1]:s[0];ring.push(p);end=key(p);
    }
    if(ring.length>=4&&key(ring[0])===end)rings.push(ring);
  }
  if(!rings.length)throw new Error('No se pudo obtener el contorno del adorno.');
  let sil=safe(polygonClipping.xor,...rings.map(r=>[[closeRing(r.slice(0,-1).length?r:r)]]));   // par-impar: respeta los huecos
  sil=simplify?simplifyMP(sil,simplify):sil;
  return {silhouette:roundMP(sil),bounds:bounds(sil),thicknessMm:+(zmax-zmin).toFixed(3),zMin:+zmin.toFixed(3),zMax:+zmax.toFixed(3),ignoredTextParts:ignored};
}

// ---------------------------------------------------------------- vista previa (SVG)
const pathOf=(mp)=>mp.map(poly=>poly.map(r=>'M'+r.map(([x,y])=>x.toFixed(2)+' '+(-y).toFixed(2)).join('L')+'Z').join('')).join('');
export function previewSvg({silhouette,result,showAnchors=true,size=520,neutral=false}){
  const B=bounds(silhouette),m=4,vb=[B.x0-m,-B.y1-m,B.w+2*m,B.h+2*m];
  const r=result||{},P=r.params||DEFAULT_PARAMS,dark='#1d4558';
  const text=r.polygons?.length?pathOf(r.polygons):'';
  const bridges=(r.bridges||[]).map(b=>pathOf(b)).join('');
  return `<svg viewBox="${vb.map(n=>n.toFixed(2)).join(' ')}" width="${size}" role="img" aria-label="Vista previa del adorno con el nombre" xmlns="http://www.w3.org/2000/svg">
<path d="${pathOf(silhouette)}" fill="#d9d4cc" fill-rule="evenodd" stroke="#8a8378" stroke-width=".25"/>
${text?`<path d="${text}" fill="#000" opacity=".22" transform="translate(.5 .7)" fill-rule="evenodd"/><path d="${text}" fill="${r.ok||neutral?'#2f6f8f':'#c0392b'}" fill-rule="evenodd" stroke="${dark}" stroke-width=".2"/>`:''}
${bridges?`<path d="${bridges}" fill="#e08a1e" opacity=".9"/>`:''}
${showAnchors?[P.anclaAx,P.anclaBx].map(x=>`<line x1="${x}" x2="${x}" y1="${vb[1]}" y2="${vb[1]+vb[3]}" stroke="#e08a1e" stroke-width=".25" stroke-dasharray="1.2 1.2"/>`).join(''):''}
</svg>`;
}

// ---------------------------------------------------------------- modelo completo (para elegir la superficie del texto)
// Todos los triángulos del 3MF (sin el texto del proyecto) en mm: Float32Array de 9 valores por triángulo.
export async function trianglesFromThreeMF(arrayBuffer){
  const zip=await readZip(arrayBuffer);
  const main=await zip.text('3D/3dmodel.model');if(!main)throw new Error('El 3MF no contiene 3D/3dmodel.model.');
  const settings=(await zip.text('Metadata/model_settings.config'))||'';
  const textParts=new Set([...settings.matchAll(/<part\b[^>]*\bid="(\d+)"[^>]*>([\s\S]*?)<\/part>/g)].filter(m=>/slic3rpe:text\b/.test(m[2])).map(m=>m[1]));
  const objs=meshes(main),item=/<build[\s\S]*?<item\b[^>]*objectid="(\d+)"/.exec(main)?.[1];
  if(!item||!objs.has(item))throw new Error('El 3MF no tiene un objeto para imprimir.');
  const out=[],cache=new Map();
  const load=async path=>{if(!cache.has(path)){const x=await zip.text(path);cache.set(path,x?meshes(x):new Map())}return cache.get(path)};
  const root=objs.get(item),sources=root.comps.length?root.comps:[{path:null,id:item,t:null}];
  for(const c of sources){
    if(textParts.has(c.id)&&root.comps.length)continue;
    const o=(c.path?await load(c.path):objs).get(c.id);if(!o?.v)continue;
    const V=o.v.map(([x,y,z])=>applyT(c.t,x,y,z));
    for(const f of o.f)for(const i of f)out.push(...V[i]);
  }
  if(!out.length)throw new Error('No se encontró la geometría en el 3MF.');
  return new Float32Array(out);
}

// Superficies planas que miran hacia arriba (tapa de una base, una placa…), de mayor a menor. Cada una: {z,area,polygon,bounds}.
export function findUpFaces(tris,{minArea=25,maxFaces=8,zTol=0.06}={}){
  const buckets=new Map();
  for(let i=0;i<tris.length;i+=9){
    const ax=tris[i],ay=tris[i+1],az=tris[i+2],bx=tris[i+3],by=tris[i+4],bz=tris[i+5],cx=tris[i+6],cy=tris[i+7],cz=tris[i+8];
    if(Math.abs(az-bz)>zTol||Math.abs(az-cz)>zTol)continue;                      // no es horizontal
    const cross=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);                                  // >0: normal hacia +z
    if(cross<=1e-9)continue;
    const key=Math.round(az/zTol);
    const b=buckets.get(key)||buckets.set(key,{zs:0,n:0,area:0,rings:[]}).get(key);
    b.zs+=az;b.n++;b.area+=cross/2;b.rings.push([[[ax,ay],[bx,by],[cx,cy],[ax,ay]]]);
  }
  const faces=[];
  for(const b of [...buckets.values()].filter(x=>x.area>=minArea).sort((a,c)=>c.area-a.area).slice(0,maxFaces)){
    let polygon;try{polygon=polygonClipping.union(...b.rings)}catch{continue}
    polygon=roundMP(simplifyMP(polygon,0.03));
    const a=area(polygon);if(a<minArea||!polygon.length)continue;
    faces.push({z:+(b.zs/b.n).toFixed(3),area:+a.toFixed(1),polygon,bounds:bounds(polygon)});
  }
  return faces.sort((a,c)=>c.area-a.area);
}
