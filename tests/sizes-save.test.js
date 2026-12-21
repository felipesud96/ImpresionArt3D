import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction} from '../server/postgres-state.js';

function setup(){
  const data=createImportedState(makeDemoStore().snapshot());
  data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
  data.state.extras={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
  applyDatabaseAction(data,'set-energy',{averageWatts:160});
  applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
  applyDatabaseAction(data,'create-product',{code:'CRISTO',name:'Cristo',price:10000,hours:3,colors:[{color:'Blanco',grams:60},{color:'Dorado',grams:20}]});
  return data;
}
const group=d=>d.state.products.filter(p=>p.code==='CRISTO'||p.baseCode==='CRISTO');

test('tabla de tamaños: crea varios tamaños de una vez con su precio, horas y gramos',()=>{
  const data=setup();
  const out=applyDatabaseAction(data,'sizes-save',{baseCode:'CRISTO',baseSizeCm:20,groupName:'Cristo',rows:[
    {sizeCm:30,dimensions:'30 cm alto',grams:160,hours:6,price:22000},
    {sizeCm:40,dimensions:'40 cm alto',grams:320,hours:12,price:40000}]});
  assert.equal(out.count,2);
  const g=group(data);assert.equal(g.length,3);
  const p30=g.find(p=>p.sizeCm===30);
  assert.equal(p30.price,22000);assert.equal(p30.hours,6);assert.equal(p30.grams,160);assert.equal(p30.name,'Cristo 30 cm');
  assert.deepEqual(p30.colors.map(c=>c.color),['Blanco','Dorado']);assert.equal(p30.colors[0].grams,120);
  assert.ok(g.every(p=>p.sizeVariantGroup));assert.equal(g.find(p=>p.code==='CRISTO').variantLabel,'20 cm');
});
test('se puede volver a editar: actualiza un tamaño existente y suma otro',()=>{
  const data=setup();
  applyDatabaseAction(data,'sizes-save',{baseCode:'CRISTO',baseSizeCm:20,rows:[{sizeCm:30,grams:160,hours:6,price:22000}]});
  const code=group(data).find(p=>p.sizeCm===30).code;
  applyDatabaseAction(data,'sizes-save',{baseCode:'CRISTO',baseSizeCm:20,rows:[{code,sizeCm:30,grams:170,hours:6.5,price:23000},{sizeCm:50,grams:500,hours:20,price:60000}]});
  const g=group(data);assert.equal(g.length,3);
  assert.equal(g.find(p=>p.code===code).price,23000);assert.equal(g.find(p=>p.code===code).grams,170);
});
test('rechaza tamaños repetidos o sin gramos y no deja cambios a medias',()=>{
  const data=setup(),antes=JSON.stringify(data.state.products);
  assert.throws(()=>applyDatabaseAction(data,'sizes-save',{baseCode:'CRISTO',baseSizeCm:20,rows:[{sizeCm:20,grams:50,hours:1,price:5000}]}),/iguales/);
  assert.throws(()=>applyDatabaseAction(data,'sizes-save',{baseCode:'CRISTO',baseSizeCm:20,rows:[{sizeCm:30,grams:100,hours:2,price:9000},{sizeCm:40,hours:3,price:9000}]}),/gramos/);
  assert.equal(JSON.stringify(data.state.products),antes);
});
