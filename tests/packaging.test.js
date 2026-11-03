import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {withPackaging,packagingRecord} from '../server/packaging.js';

test('El inventario de bolsas distingue recepción, reserva, consumo y cancelación',()=>{
 const items=[
  packagingRecord('ITEM',{id:'EMP-001',code:'EMP-001',quantity:5,unitCost:100,data:{name:'Bolsa de papel',minimum:3},status:'Activo'}),
  packagingRecord('PURCHASE',{id:'p-1',code:'EMP-001',quantity:10,unitCost:300,data:{supplier:'Papelera'},status:'Por recibir'}),
  packagingRecord('ORDER',{id:'PED-6',data:{lines:[{code:'EMP-001',name:'Bolsa de papel',quantity:2,unitCost:100}]}})
 ];
 const state={products:[],sales:[{row:6,status:'Por hacer',profit:1000,date:'03/11/2026'}],
  months:[{index:0,profit:1000,tithe:100,afterTithe:900}],settings:{tithePercent:.1},features:{}};
 let data=withPackaging(state,{enabled:true,records:items});
 assert.equal(data.packaging.items[0].available,3);
 assert.equal(data.packaging.items[0].physical,5);
 assert.equal(data.packaging.items[0].reserved,2);
 assert.equal(data.sales[0].packagingCost,200);
 assert.equal(data.sales[0].profitAfterPackaging,800);
 assert.equal(data.months[0].profitAfterPackaging,800);
 items[1].status='Recibido';
 data=withPackaging(state,{enabled:true,records:items});
 assert.equal(data.packaging.items[0].available,13);
 assert.equal(data.packaging.items[0].unitCost,233.33);
 let delivered=withPackaging({...state,sales:[{...state.sales[0],status:'Por entregar'}]},{enabled:true,records:items});
 assert.equal(delivered.packaging.items[0].physical,13);
 assert.equal(delivered.packaging.items[0].reserved,0);
 assert.equal(delivered.packaging.items[0].used,2);
 let cancelled=withPackaging({...state,sales:[{...state.sales[0],status:'Cancelado'}]},{enabled:true,records:items});
 assert.equal(cancelled.packaging.items[0].available,15);
 assert.equal(cancelled.sales[0].packagingCost,0);
});

test('API: registrar compras de bolsas y asignar empaques a pedidos sin duplicar gasto',async t=>{
 const port=16100+Math.floor(Math.random()*1500);
 const proc=spawn(process.execPath,['server/index.js'],{cwd:new URL('../',import.meta.url).pathname,
   env:{...process.env,DEMO_MODE:'true',PORT:String(port)},stdio:'pipe'});
 t.after(()=>proc.kill('SIGTERM'));
 const base='http://127.0.0.1:'+port;
 let ready=false;
 for(let i=0;i<60;i++){try{const r=await fetch(base+'/api/health');if(r.ok){ready=true;break}}catch{}await sleep(70)}
 assert.ok(ready,'servidor de demo levanta');
 const response=await fetch(base+'/api/session');
 const cookie=response.headers.get('set-cookie').split(';')[0],session=await response.json();
 const req=async(path,method='GET',data)=>{const r=await fetch(base+path,{method,headers:{cookie,'X-CSRF-Token':session.csrf,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});return {status:r.status,data:await r.json()}};
 let r=await req('/api/packaging/items','POST',{name:'Bolsa transparente pequeña',initial:5,initialUnitCost:100,minimum:3});
 assert.equal(r.status,200,JSON.stringify(r.data));
 const code=r.data.item.code;
 let state=(await req('/api/state')).data;
 assert.equal(state.packaging.items[0].available,5);
 r=await req('/api/packaging/purchases','POST',{code,quantity:10,total:3000,date:'2026-11-03',supplier:'Papelera',received:false});
 assert.equal(r.status,200,JSON.stringify(r.data));
 const purchaseId=state.packaging.purchases?.[0]?.id || (await req('/api/state')).data.packaging.purchases[0].id;
 state=(await req('/api/state')).data;
 assert.equal(state.packaging.items[0].available,5,'no sumar compra por recibir');
 r=await req('/api/packaging/purchases/'+purchaseId+'/receive','PATCH',{});
 assert.equal(r.status,200,JSON.stringify(r.data));
 state=(await req('/api/state')).data;
 assert.equal(state.packaging.items[0].available,15);
 const newOrder=await req('/api/items','POST',{kind:'orders',data:{code:'DEMO-002',client:'Prueba de empaque',date:'2026-11-03',
  quantity:2,price:6500,boleta:'No',payment:'Pendiente',status:'Por hacer',colors:['Rojo','Blanco']}});
 assert.equal(newOrder.status,200,JSON.stringify(newOrder.data));
 const row=newOrder.data.record.row;
 r=await req('/api/packaging/orders/'+row,'PATCH',{lines:[{code,quantity:2}]});
 assert.equal(r.status,200,JSON.stringify(r.data));
 state=(await req('/api/state')).data;
 assert.equal(state.packaging.items[0].reserved,2);
 assert.equal(state.packaging.items[0].available,13);
 const sale=state.sales.find(s=>s.row===row);
 assert.ok(sale.packagingCost>0);
 assert.equal(sale.costFrozen,true,'la nueva venta conserva su costo');
 assert.equal(sale.profitAfterPackaging,Math.round((sale.profitLocked-sale.packagingCost)*100)/100,'el costo congelado se ajusta por empaque');
 assert.equal(state.packaging.items[0].unitCost,233.33);
 r=await req('/api/quote','POST',{code:'DEMO-002',quantity:2,price:6500,boleta:'No',hoursPerDay:10,
  colors:['Rojo','Blanco'],packaging:[{code,quantity:2}]});
 assert.equal(r.status,200,JSON.stringify(r.data));
 assert.equal(r.data.packaging.length,1);
 assert.ok(r.data.packagingCost>0);
 const repeat=await req('/api/packaging/orders/'+row,'PATCH',{lines:[{code,quantity:2}]});
 assert.equal(repeat.status,200,JSON.stringify(repeat.data));
 assert.equal((await req('/api/state')).data.packaging.items[0].available,13,'editar no duplica reservas');
 r=await req('/api/items/orders/'+row,'PATCH',{status:'Por entregar'});
 assert.equal(r.status,200,JSON.stringify(r.data));
 state=(await req('/api/state')).data;
 assert.equal(state.packaging.items[0].physical,13);
 assert.equal(state.packaging.items[0].used,2);
 r=await req('/api/items/orders/'+row,'PATCH',{status:'Cancelado'});
 assert.equal(r.status,200,JSON.stringify(r.data));
 assert.equal((await req('/api/state')).data.packaging.items[0].available,15,'cancelado sin reserva');
 const secondSession=await fetch(base+'/api/session');
 const cookie2=secondSession.headers.get('set-cookie').split(';')[0];
 const other=await fetch(base+'/api/state',{headers:{cookie:cookie2}}).then(x=>x.json());
 assert.equal(other.packaging.items.length,0,'datos de demo separados por sesión');
});
