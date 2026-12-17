import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction} from '../server/postgres-state.js';
import {customQuote,createCustomRequest,decideCustomRequest,saveCustomSettings,cleanCustomerName,listCustom} from '../server/custom-orders.js';
import {publicCatalog} from '../public/phase3-commercial.js';

const sq=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
function setup(){
  const data=createImportedState(makeDemoStore().snapshot());
  data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
  data.state.extras={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
  applyDatabaseAction(data,'set-energy',{averageWatts:160});
  applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
  applyDatabaseAction(data,'create-product',{code:'ESFERA-NOMBRE',name:'Esfera con nombre',price:4500,hours:1.5,colors:[{color:'Blanco',grams:11}],
    allowedColors:['Blanco','Rojo'],nameRelief:{enabled:true,silhouette:[[sq(-30,-5,41,5)]],template:{name:'x.3mf'}}});
  applyDatabaseAction(data,'create-product',{code:'LISO',name:'Liso',price:1000,hours:1,colors:[{color:'Blanco',grams:5}]});
  applyDatabaseAction(data,'publish-product',{code:'ESFERA-NOMBRE',published:true});
  return data;
}
const req=(o={})=>({code:'ESFERA-NOMBRE',quantity:2,boleta:'No',tier:'normal',name:'Juan Pablo',customer:'Ana Pérez',phone:'+56 9 1234 5678',color:'Rojo',...o});

test('el catálogo público expone la configuración de nombre, sin costos',()=>{
  const item=publicCatalog(setup()).items[0];
  assert.equal(item.custom.fieldLabel,'Nombre');
  assert.ok(item.custom.silhouette.length&&item.custom.params.relieveMm===1);
  assert.ok(!JSON.stringify(item).match(/unitCost|margin|profit|filamentCost/));
});
test('cotización: precio, IVA incluido y opciones de entrega',()=>{
  const data=setup();
  const sin=customQuote(data,req());
  assert.equal(sin.subtotal,9000);assert.equal(sin.ivaIncluded,0);
  const con=customQuote(data,req({boleta:'Sí'}));
  assert.equal(con.subtotal,9000);assert.ok(con.ivaIncluded>1400&&con.ivaIncluded<1500);
  assert.equal(sin.options[0].id,'normal');assert.equal(sin.options[0].total,9000);
  for(const o of sin.options.slice(1))assert.equal(o.total,9000+o.fee);
});
test('rechaza productos sin nombre personalizable, no publicados o con cantidad inválida',()=>{
  const data=setup();
  assert.throws(()=>customQuote(data,req({code:'LISO'})),/no está publicado|no admite/);
  assert.throws(()=>customQuote(data,req({quantity:0})),/cantidad/);
  assert.throws(()=>customQuote(data,req({color:'Verde'})),/color/);
});
test('valida el nombre del cliente',()=>{
  assert.equal(cleanCustomerName('  María   José '),'María José');
  for(const bad of ['','<script>','A'.repeat(31),'123','Ana\nB;DROP'])assert.throws(()=>cleanCustomerName(bad),/nombre/i);
});
test('la solicitud queda por aprobar y se recalcula en el servidor',()=>{
  const data=setup();
  const out=createCustomRequest(data,req({total:1}));
  assert.equal(out.total,9000);assert.match(out.reference,/^P-\d{6}$/);
  const r=listCustom(data).requests[0];
  assert.equal(r.status,'Por aprobar');assert.equal(r.phone,'56912345678');assert.equal(r.orderRow,null);
});
test('urgencia: el recargo se suma y la fecha respeta la tabla',()=>{
  const data=setup();
  // cola larga para que las urgencias tengan sentido
  for(let i=0;i<6;i++)applyDatabaseAction(data,'create-order',{code:'LISO',quantity:10,client:'Cola',price:1000,boleta:'No',status:'Por hacer',payment:'Pendiente'});
  const q=customQuote(data,req());
  const ids=q.options.map(o=>o.id);assert.ok(ids.includes('semana')&&ids.includes('express'));
  const express=q.options.find(o=>o.id==='express');
  assert.equal(express.fee,3000);       // 3 h de impresión: 2000 + 1 h extra × 1000
  assert.equal(q.options.find(o=>o.id==='semana').fee,1500);  // 1000 + 1 h extra × 500
  assert.equal(express.total,9000+3000);
});
test('aprobar crea el pedido; rechazar no; no se aprueba dos veces',()=>{
  const data=setup();
  createCustomRequest(data,req());createCustomRequest(data,req({name:'Ana',phone:'999999999'}));
  const [b,a]=listCustom(data).requests;
  const before=data.state.sales.length;
  const done=decideCustomRequest(data,{id:a.id,decision:'approve'});
  assert.equal(data.state.sales.length,before+1);
  const sale=data.state.sales.find(s=>s.row===done.orderRow);
  assert.equal(sale.client,'Ana Pérez');assert.ok(Math.abs(sale.gross-9000)<=2);assert.match(sale.detail,/Nombre: Juan Pablo/);
  assert.throws(()=>decideCustomRequest(data,{id:a.id,decision:'approve'}),/ya fue revisada/);
  decideCustomRequest(data,{id:b.id,decision:'reject',reason:'Sin stock'});
  assert.equal(data.state.sales.length,before+1);
});
test('límite de solicitudes pendientes por teléfono y ajustes validados',()=>{
  const data=setup();
  for(let i=0;i<4;i++)createCustomRequest(data,req());
  assert.throws(()=>createCustomRequest(data,req()),/en revisión/);
  assert.equal(saveCustomSettings(data,{hoursPerDay:8}).hoursPerDay,8);
  assert.throws(()=>saveCustomSettings(data,{hoursPerDay:99}),/horas/);
});
