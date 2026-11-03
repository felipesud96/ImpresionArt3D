import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {deriveCustomers,computeProduction,reorderSuggestions,businessInsights,priceGuidance} from '../server/insights.js';
import {freezeCost,withFrozenCosts} from '../server/costs.js';
import {withPackaging} from '../server/packaging.js';

test('CRM e indicadores operativos basados en ventas, sin duplicar cancelados',()=>{
 const sales=[
 {row:6,client:'María',date:'03/11/2026',status:'Por hacer',code:'ESF-01',product:'Esfera',quantity:2,gross:9000,payment:'Pagado',delivery:'01/11/2026'},
 {row:7,client:'MARÍA',date:'02/11/2026',status:'Entregado',code:'ESF-01',product:'Esfera',quantity:1,gross:4500,payment:'Pendiente'},
 {row:8,client:'Pedro',date:'03/11/2026',status:'Cancelado',code:'ESF-01',gross:8000}
 ];
 const clients=deriveCustomers(sales);
 assert.equal(clients.length,1);
 assert.equal(clients[0].orders,2);
 assert.equal(clients[0].paidSales,9000);
 const prod=computeProduction(sales,[{code:'ESF-01',hours:2}], '2026-11-03');
 assert.equal(prod.pendingOrders,1);
 assert.equal(prod.pendingHours,4);
 assert.equal(prod.late,1);
});
test('Lista de compra distingue gramos y unidades de empaques',()=>{
 const state={inventory:[{color:'Negro',available:100,minimum:200,costPerGram:15}],
 packaging:{items:[{name:'Caja',available:3,minimum:10,unitCost:200}]},sales:[]};
 const out=reorderSuggestions(state);
 assert.equal(out.length,2);
 assert.equal(out.find(x=>x.type==='Filamento').buy,100);
 assert.equal(out.find(x=>x.type==='Empaque').buy,7);
});
test('Precios mínimos y margen objetivo con IVA cuando corresponde',()=>{
 const estimate={boleta:'Sí',cost:10000,quantity:2,vat:1900,net:10000};
 const result=priceGuidance(estimate,{targetMargin:.3});
 assert.equal(result.breakEvenUnit,5950);
 assert.equal(result.recommendedUnit,8500);
 assert.throws(()=>priceGuidance(estimate,{targetMargin:1}),/margen/i);
});
test('Costo histórico congelado no cambia al recalcular costo de producto',()=>{
 const original={sales:[{row:6,status:'Por hacer',code:'ESF-01',profit:3800,date:'03/11/2026'}],
  products:[],months:[{index:0,profit:3800,tithe:380,afterTithe:3420}],settings:{tithePercent:.1},features:{}};
 const first=freezeCost({saleRow:6,date:'03/11/2026',code:'ESF-01',cost:1200,profit:4000,vat:0,gross:5200,colors:[]});
 const frozen=withFrozenCosts(original,{enabled:true,entries:[first]});
 const final=withPackaging(frozen,{enabled:true,records:[]});
 assert.equal(final.sales[0].profitLocked,4000);
 assert.equal(final.sales[0].profitAfterPackaging,4000);
 assert.equal(final.months[0].profitAfterPackaging,4000);
 assert.equal(final.months[0].titheAfterPackaging,400);
});
test('API demo: cotizador guiado e historial de costos nuevos',async t=>{
 const port=18700+Math.floor(Math.random()*900);
 const child=spawn(process.execPath,['server/index.js'],{cwd:new URL('../',import.meta.url).pathname,
  env:{...process.env,PORT:String(port),DEMO_MODE:'true'},stdio:'pipe'});
 t.after(()=>child.kill('SIGTERM'));
 const root='http://127.0.0.1:'+port;
 let ready=false;
 for(let i=0;i<60;i++){try{const r=await fetch(root+'/api/health');if(r.ok){ready=true;break}}catch{}await wait(100)}
 assert.ok(ready,'servidor debe iniciar');
 const auth=await fetch(root+'/api/session');
 const cookie=auth.headers.get('set-cookie').split(';')[0],session=await auth.json();
 const call=async(path,method='GET',data)=>{
  const r=await fetch(root+path,{method,headers:{cookie,'X-CSRF-Token':session.csrf,...(data?{'Content-Type':'application/json'}:{})},
   body:data?JSON.stringify(data):undefined});
  return {status:r.status,data:await r.json()};
 };
 const initial=(await call('/api/state')).data;
 assert.ok(initial.insights?.searchItems?.length);
 assert.ok(Array.isArray(initial.insights.customers));
 let q=await call('/api/quote','POST',{code:'DEMO-001',quantity:1,price:4500,boleta:'No',hoursPerDay:10,
  colors:['Blanco','Dorado'],targetMargin:.4});
 assert.equal(q.status,200,JSON.stringify(q.data));
 assert.ok(q.data.pricing.recommendedUnit>=q.data.pricing.breakEvenUnit);
 const create=await call('/api/items','POST',{kind:'orders',data:{code:'DEMO-001',client:'Cliente UX',quantity:1,
  date:'2026-11-03',price:4500,boleta:'No',payment:'Pendiente',status:'Por hacer',colors:['Blanco','Dorado']}});
 assert.equal(create.status,200,JSON.stringify(create.data));
 const fresh=(await call('/api/state')).data;
 const order=fresh.sales.find(o=>o.row===create.data.record.row);
 assert.equal(order.costFrozen,true,'el costo de la venta demo queda congelado');
 assert.ok(order.profitLocked>0);
 assert.equal(fresh.insights.customers.some(x=>x.name==='Cliente UX'),true);
 assert.ok(fresh.insights.production.pendingOrders>=initial.insights.production.pendingOrders+1);
});
