import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 quotationData,quoteSvg,quotePngBlob,quoteImageName,
 downloadPreparedQuotePng,sharePreparedQuotePng
} from '../public/quote-image.js';

const quote={product:{code:'PORTA',name:'Portafoto circular'},quantity:7,gross:14000,unitPrice:2000};
const data=quotationData({quote,photoUnits:7,photoUnitPrice:500,customer:'Marieta',colors:['Dorado'],date:new Date(2026,10,9)});
const previousGlobals=new Map();
const setGlobal=(key,value)=>{if(!previousGlobals.has(key))previousGlobals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})};
const restore=()=>{for(const [key,descriptor] of previousGlobals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}previousGlobals.clear()};
test('La condición de pago es amable y está integrada al pie de la imagen',()=>{
 const svg=quoteSvg(data);
 assert.match(svg,/Puedes confirmar tu pedido/);
 assert.match(svg,/con abono o con el/);
 assert.match(svg,/pago total/);
 assert.match(svg,/Gracias por cotizar con nosotros/);
 assert.match(svg,/TOTAL: \$17\.500/);
 assert.doesNotMatch(svg,/Valores en CLP/);
 assert.match(svg,/font-size="30"/);
});
test('PNG se prepara desde la misma imagen SVG que ve el cliente',async()=>{
 const calls=[];
 class FakeImage{
  naturalWidth=1080;
  complete=false;
  set src(value){calls.push(['image',value.slice(0,45)]);this.complete=true;queueMicrotask(()=>this.onload?.())}
 }
 setGlobal('Image',FakeImage);
 setGlobal('document',{createElement:tag=>{
  assert.equal(tag,'canvas');
  return {width:0,height:0,getContext:()=>({
   fillRect:()=>calls.push(['fill']),drawImage:()=>calls.push(['draw']),
   set fillStyle(v){calls.push(['color',v])}
  }),toBlob:(cb,type)=>{calls.push(['blob',type]);cb(new Blob(['fake-png'],{type}))}};
 }});
 try{
  const blob=await quotePngBlob(data);
  assert.equal(blob.type,'image/png');
  assert.equal(blob.size,8);
  assert.ok(calls.some(x=>x[0]==='image'&&x[1].startsWith('data:image/svg+xml')));
  assert.deepEqual(calls.at(-1),['blob','image/png']);
 }finally{restore()}
});
test('Descarga PNG ocurre sin ninguna espera asíncrona entre el clic y el enlace',()=>{
 const actions=[];
 const img=new Blob(['png'],{type:'image/png'});
 const url={createObjectURL:()=>{actions.push('blob-url');return 'blob:quote'},revokeObjectURL:()=>{}};
 const anchor={style:{},set href(v){actions.push('href')},set download(v){actions.push(['filename',v])},click:()=>actions.push('click'),remove:()=>actions.push('remove')};
 setGlobal('URL',url);
 setGlobal('document',{body:{appendChild:()=>actions.push('append')},createElement:()=>anchor});
 setGlobal('setTimeout',()=>{});
 try{
  const result=downloadPreparedQuotePng(data,img);
  assert.equal(result,img);
  assert.ok(actions.includes('click'));
  assert.ok(quoteImageName(data).endsWith('.png'));
 }finally{restore()}
});
test('Compartir archivos se invoca directamente, respetando la activación del usuario',async()=>{
 const actions=[];
 const img=new Blob(['png'],{type:'image/png'});
 class TestFile extends Blob{constructor(parts,name,options){super(parts,options);this.name=name}}
 setGlobal('File',TestFile);
 setGlobal('navigator',{canShare:({files})=>files.length===1,share:args=>{actions.push(args);return Promise.resolve()}});
 try{
  const call=sharePreparedQuotePng(data,img);
  assert.equal(actions.length,1);
  assert.equal(actions[0].files[0].type,'image/png');
  assert.equal(await call,true);
 }finally{restore()}
});
test('Si no hay Web Share de archivos, se indica que se debe adjuntar el PNG',()=>{
 const img=new Blob(['png'],{type:'image/png'});
 setGlobal('navigator',{canShare:()=>false});
 try{assert.equal(sharePreparedQuotePng(data,img),false)}
 finally{restore()}
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/const blob=await quotePngBlob\(data\)/);
 assert.match(app,/downloadPreparedQuotePng\(data,pngReady\)/);
 assert.match(app,/sharePreparedQuotePng\(data,pngReady\)/);
 assert.match(app,/Adjunta esa imagen en WhatsApp/);
 assert.match(app,/descargada/);
});
