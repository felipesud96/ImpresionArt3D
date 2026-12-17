// Genera un archivo 3MF (milímetros) con el adorno y el nombre en relieve, listo para abrir en Creality Print.
// El adorno se reconstruye extruyendo su silueta (válido para adornos planos); el nombre llega a baseMm+relieveMm.
import earcut from './vendor/earcut.js';

const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=bytes=>{let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=crcTable[(c^bytes[i])&0xff]^(c>>>8);return(c^0xffffffff)>>>0};

// ZIP sin compresión (método 0): suficiente y sin dependencias.
export function zipStore(files){
  const enc=new TextEncoder(),parts=[],central=[];let offset=0;
  for(const [name,content] of files){
    const nameBytes=enc.encode(name),data=typeof content==='string'?enc.encode(content):content,crc=crc32(data);
    const local=new Uint8Array(30+nameBytes.length),dv=new DataView(local.buffer);
    dv.setUint32(0,0x04034b50,true);dv.setUint16(4,20,true);dv.setUint16(6,0x0800,true);dv.setUint32(14,crc,true);
    dv.setUint32(18,data.length,true);dv.setUint32(22,data.length,true);dv.setUint16(26,nameBytes.length,true);local.set(nameBytes,30);
    const cen=new Uint8Array(46+nameBytes.length),cv=new DataView(cen.buffer);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint32(16,crc,true);
    cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nameBytes.length,true);cv.setUint32(42,offset,true);cen.set(nameBytes,46);
    parts.push(local,data);central.push(cen);offset+=local.length+data.length;
  }
  const cdSize=central.reduce((a,c)=>a+c.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,cdSize,true);ev.setUint32(16,offset,true);
  const out=new Uint8Array(offset+cdSize+22);let p=0;for(const a of [...parts,...central,end]){out.set(a,p);p+=a.length}
  return out;
}

// Prisma vertical de un multipolígono [[ext,hueco…],…] entre z0 y z1. Devuelve {v:[x,y,z…],t:[i,j,k…]}.
export function extrude(multi,z0,z1){
  const v=[],t=[];
  for(const poly of multi){
    const rings=poly.map(r=>{const q=r.slice(0,-1);return q.length>=3?q:null}).filter(Boolean);
    if(!rings.length)continue;
    const flat=[],holes=[];
    rings.forEach((r,i)=>{if(i)holes.push(flat.length/2);for(const [x,y] of r)flat.push(x,y)});
    const base=v.length/3,n=flat.length/2;
    for(const z of [z0,z1])for(let i=0;i<n;i++)v.push(flat[2*i],flat[2*i+1],z);
    const tri=earcut(flat,holes.length?holes:undefined,2);
    for(let i=0;i<tri.length;i+=3){
      t.push(base+tri[i],base+tri[i+2],base+tri[i+1]);                 // tapa inferior (normal hacia abajo)
      t.push(base+n+tri[i],base+n+tri[i+1],base+n+tri[i+2]);           // tapa superior
    }
    let start=0;                                                        // paredes: se orientan según el sentido de cada anillo
    rings.forEach((r,ri)=>{
      let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}
      const ccw=a>0,isHole=ri>0,flip=ccw===isHole;
      for(let i=0;i<r.length;i++){
        const j=(i+1)%r.length,i0=base+start+i,i1=base+start+j;
        if(!flip)t.push(i0,i1,i1+n,i0,i1+n,i0+n);else t.push(i0,i1+n,i1,i0,i0+n,i1+n);
      }
      start+=r.length;
    });
  }
  return {v,t};
}
const meshXml=(id,name,m)=>`<object id="${id}" name="${name}" type="model"><mesh><vertices>${
  Array.from({length:m.v.length/3},(_,i)=>`<vertex x="${+m.v[3*i].toFixed(4)}" y="${+m.v[3*i+1].toFixed(4)}" z="${+m.v[3*i+2].toFixed(4)}"/>`).join('')
}</vertices><triangles>${Array.from({length:m.t.length/3},(_,i)=>`<triangle v1="${m.t[3*i]}" v2="${m.t[3*i+1]}" v3="${m.t[3*i+2]}"/>`).join('')}</triangles></mesh></object>`;
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// silhouette y namePolygons son multipolígonos en mm (mismo marco). Devuelve Uint8Array del .3mf.
export function buildThreeMF({silhouette,namePolygons,baseMm,relieveMm,title='Adorno con nombre',bed=[110,110]}){
  if(!silhouette?.length||!namePolygons?.length)throw new Error('Falta el adorno o el nombre para generar el archivo.');
  const base=extrude(silhouette,0,baseMm),text=extrude(namePolygons,0,baseMm+relieveMm);
  const model=`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="es-CL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${esc(title)}</metadata><metadata name="Application">ImpresionArt3D</metadata><resources>${meshXml(1,'Adorno',base)}${meshXml(2,'Nombre',text)}<object id="3" name="${esc(title)}" type="model"><components><component objectid="1"/><component objectid="2"/></components></object></resources><build><item objectid="3" transform="1 0 0 0 1 0 0 0 1 ${bed[0]} ${bed[1]} 0"/></build></model>`;
  return zipStore([
    ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],
    ['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
    ['3D/3dmodel.model',model]
  ]);
}

// Modelo original (triángulos sueltos en mm) + texto en relieve sobre una superficie. El texto nace un poco bajo la
// superficie para que se funda con el modelo al laminar.
export function buildSurfaceThreeMF({tris,namePolygons,z0,relieveMm,title='Modelo con texto',bed=[110,110]}){
  if(!tris?.length||!namePolygons?.length)throw new Error('Falta el modelo o el texto para generar el archivo.');
  const ids=new Map(),v=[],t=[];
  for(let i=0;i<tris.length;i+=3){
    const key=tris[i].toFixed(4)+','+tris[i+1].toFixed(4)+','+tris[i+2].toFixed(4);
    let id=ids.get(key);if(id===undefined){id=v.length/3;ids.set(key,id);v.push(tris[i],tris[i+1],tris[i+2])}
    t.push(id);
  }
  const text=extrude(namePolygons,z0-0.2,z0+relieveMm);
  const model=`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="es-CL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${esc(title)}</metadata><metadata name="Application">ImpresionArt3D</metadata><resources>${meshXml(1,'Modelo',{v,t})}${meshXml(2,'Texto',text)}<object id="3" name="${esc(title)}" type="model"><components><component objectid="1"/><component objectid="2"/></components></object></resources><build><item objectid="3" transform="1 0 0 0 1 0 0 0 1 ${bed[0]} ${bed[1]} 0"/></build></model>`;
  return zipStore([
    ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],
    ['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
    ['3D/3dmodel.model',model]
  ]);
}
