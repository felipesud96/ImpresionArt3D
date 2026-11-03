import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {withVariants} from '../server/variants.js';

test('Las variantes se agrupan bajo producto base y heredan su imagen',()=>{
 const state={products:[
  {code:'ESFERA',name:'Esfera',imageUrl:'https://example.com/esfera.jpg',colors:[{color:'Rojo',grams:82}],price:6000},
  {code:'ESFERA-V01',name:'Esfera · Blanca dorada',imageUrl:'',colors:[{color:'Blanco',grams:78},{color:'Dorado',grams:4}],price:7500}
 ],sales:[{code:'ESFERA-V01'}],features:{}};
 const result=withVariants(state,{enabled:true,entries:[{baseCode:'ESFERA',code:'ESFERA-V01',label:'Blanco + Dorado',mode:'FIJA',active:true}]});
 assert.equal(result.products.filter(p=>!p.isVariant).length,1);
 assert.equal(result.products[1].variantMode,'FIJA');
 assert.equal(result.products[1].imageUrl,'https://example.com/esfera.jpg');
 assert.equal(result.sales[0].variantLabel,'Blanco + Dorado');
});

test('Flujo demo: crear variantes libres y fijas, cotizar, descontar stock e inactivar',async t=>{
 const port=15600+Math.floor(Math.random()*1500);
 const proc=spawn(process.execPath,['server/index.js'],{cwd:new URL('../',import.meta.url).pathname,env:{...process.env,DEMO_MODE:'true',PORT:String(port)},stdio:'pipe'});
 t.after(()=>proc.kill('SIGTERM'));
 const base='http://127.0.0.1:'+port;
 let ready=false;
 for(let i=0;i<50;i++){try{const r=await fetch(base+'/api/health');if(r.ok){ready=true;break}}catch{}await delay(80)}
 assert.equal(ready,true,'el servidor de demo debe levantar');
 const sessionResponse=await fetch(base+'/api/session');
 const cookie=sessionResponse.headers.get('set-cookie').split(';')[0];
 const session=await sessionResponse.json();
 const call=async(path,method='GET',data)=>{const r=await fetch(base+path,{method,headers:{cookie,'X-CSRF-Token':session.csrf,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});return {status:r.status,data:await r.json()}};
 const original=(await call('/api/state')).data;
 const whiteBefore=original.inventory.find(x=>x.color==='Blanco').reserved;
 const free=await call('/api/variants','POST',{
  baseCode:'DEMO-002',label:'Un color libre',mode:'LIBRE',
  colors:[{color:'Rojo',grams:82}],hours:3,price:6500,active:true
 });
 assert.equal(free.status,200,JSON.stringify(free.data));
 const freeSku=free.data.variant.code;
 assert.match(freeSku,/^DEMO-002-V\d+$/);
 const mid=(await call('/api/state')).data;
 assert.equal(mid.products.find(x=>x.code===freeSku).variantMode,'LIBRE');
 assert.equal(mid.products.find(x=>x.code===freeSku).baseCode,'DEMO-002');
 const order=await call('/api/items','POST',{kind:'orders',data:{
  code:freeSku,client:'Cliente prueba',date:'2026-11-04',quantity:2,price:6500,
  colors:['Blanco'],status:'Por hacer',payment:'Pendiente',boleta:'No'
 }});
 assert.equal(order.status,200,JSON.stringify(order.data));
 const afterOrder=(await call('/api/state')).data;
 assert.equal(afterOrder.inventory.find(x=>x.color==='Blanco').reserved-whiteBefore,164,'82 g x 2 quedan reservados en blanco');
 const priced=await call('/api/quote','POST',{code:freeSku,quantity:2,price:6500,boleta:'No',hoursPerDay:10,colors:['Blanco']});
 assert.equal(priced.status,200,JSON.stringify(priced.data));
 assert.equal(priced.data.materials[0].grams,164);
 const fixed=await call('/api/variants','POST',{
  baseCode:'DEMO-002',label:'Blanco con dorado',mode:'FIJA',
  colors:[{color:'Blanco',grams:78},{color:'Dorado',grams:4}],hours:3,price:7500,active:true
 });
 assert.equal(fixed.status,200,JSON.stringify(fixed.data));
 const fixedSku=fixed.data.variant.code;
 const invalid=await call('/api/items','POST',{kind:'orders',data:{
  code:fixedSku,client:'Cliente prueba',date:'2026-11-04',quantity:1,price:7500,
  colors:['Rojo','Dorado'],status:'Por hacer',payment:'Pendiente',boleta:'No'
 }});
 assert.equal(invalid.status,400,'no se permite cambiar los colores de una receta FIJA');
 const goodQuote=await call('/api/quote','POST',{code:fixedSku,quantity:2,price:7500,boleta:'No',hoursPerDay:10});
 assert.equal(goodQuote.status,200,JSON.stringify(goodQuote.data));
 assert.deepEqual(goodQuote.data.materials.map(x=>x.grams),[156,8]);
 const deactivate=await call('/api/variants/'+fixedSku,'PATCH',{
  label:'Blanco con dorado',mode:'FIJA',
  colors:[{color:'Blanco',grams:78},{color:'Dorado',grams:4}],hours:3,price:7500,active:false
 });
 assert.equal(deactivate.status,200,JSON.stringify(deactivate.data));
 const state=(await call('/api/state')).data;
 assert.equal(state.products.find(x=>x.code===fixedSku).active,false);
 const inactiveQuote=await call('/api/quote','POST',{code:fixedSku,quantity:1,price:7500,boleta:'No',hoursPerDay:10});
 assert.equal(inactiveQuote.status,409);
 const other=await fetch(base+'/api/session');
 const cookieOther=other.headers.get('set-cookie').split(';')[0];
 const independent=await fetch(base+'/api/state',{headers:{cookie:cookieOther}}).then(r=>r.json());
 assert.equal(independent.products.some(x=>x.isVariant),false,'las variantes demo no pasan a otra sesión');
});
