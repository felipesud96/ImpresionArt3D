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
  applyDatabaseAction(data,'create-product',{code:'ESFERA',name:'Esfera',price:5000,hours:1,colors:[{color:'Blanco',grams:11}]});
  return data;
}
const pedido=(extra={})=>({items:[{code:'ESFERA',quantity:2,price:5000,colors:['Blanco']}],client:'Ana',date:'2026-12-10',boleta:'No',status:'Por hacer',rushFee:0,...extra});

test('pedido: puede quedar pendiente, con abono o pagado desde el formulario',()=>{
  const d=setup();
  const a=applyDatabaseAction(d,'create-order',pedido());
  const b=applyDatabaseAction(d,'create-order',pedido({payment:'Abono',paidAmount:3000,paymentNote:'Transferencia'}));
  const c=applyDatabaseAction(d,'create-order',pedido({payment:'Pagado'}));
  const get=r=>d.state.sales.find(x=>x.row===r.row);
  assert.equal(get(a).payment,'Pendiente');assert.equal(get(a).balance,10000);
  assert.equal(get(b).payment,'Abono');assert.equal(get(b).paidAmount,3000);assert.equal(get(b).balance,7000);
  assert.equal(get(c).payment,'Pagado');assert.equal(get(c).balance,0);
  assert.equal(d.state.extras.payments.length,2);                       // quedan como cobros reales
  assert.equal(d.state.extras.cashByMonth['2026-12'],13000);            // y suman a la caja del mes
  assert.equal(d.state.extras.payments[0].data.note,'Transferencia');
});
test('pedido: rechaza abonos inválidos y no deja el pedido a medias',()=>{
  const d=setup(),antes=d.state.sales.length;
  assert.throws(()=>applyDatabaseAction(d,'create-order',pedido({payment:'Abono',paidAmount:0})),/abono|monto/i);
  assert.throws(()=>applyDatabaseAction(d,'create-order',pedido({payment:'Abono',paidAmount:99999})),/superar/);
  assert.throws(()=>applyDatabaseAction(d,'create-order',pedido({payment:'Abono',paidAmount:10000})),/Pagó todo/);
  assert.throws(()=>applyDatabaseAction(d,'create-order',pedido({payment:'Rara'})),/pago/i);
  assert.equal(d.state.sales.length,antes);
});

test('compra con varios colores: una sola compra, cada color suma a su stock',()=>{
  const d=setup(),stock=c=>d.state.inventory.find(x=>x.color===c)?.initial??0;
  const out=applyDatabaseAction(d,'create-purchase-batch',{supplier:'MercadoLibre',date:'2026-12-20',boleta:'Sí',received:true,quotas:3,firstQuota:'2026-12-20',surcharge:1000,
    lines:[{color:'Blanco',rolls:2,gramsPerRoll:1000,total:24000},{color:'Roble',rolls:1,gramsPerRoll:1000,total:14000}]});
  assert.equal(out.count,2);assert.equal(out.total,38000);
  const [a,b]=out.rows.map(r=>d.state.purchases.find(p=>p.row===r));
  assert.equal(a.grams,2000);assert.equal(b.grams,1000);assert.equal(a.supplier,'MercadoLibre');
  assert.equal(a.purchaseGroup,b.purchaseGroup);
  assert.equal(a.surcharge+b.surcharge,1000);                         // el recargo se reparte sin perder pesos
  assert.ok(d.state.inventory.some(x=>x.color==='Roble'));
});
test('compra con varios colores: rechaza repetidos y no deja nada a medias',()=>{
  const d=setup(),antes=d.state.purchases.length;
  assert.throws(()=>applyDatabaseAction(d,'create-purchase-batch',{supplier:'X',date:'2026-12-20',lines:[{color:'Blanco',rolls:1,gramsPerRoll:1000,total:1},{color:'blanco',rolls:1,gramsPerRoll:1000,total:1}]}),/repetido/);
  assert.throws(()=>applyDatabaseAction(d,'create-purchase-batch',{supplier:'X',date:'2026-12-20',lines:[{color:'Blanco',rolls:1,gramsPerRoll:1000,total:5000},{color:'Roble',rolls:1,gramsPerRoll:1000}]}),/importe/);
  assert.equal(d.state.purchases.length,antes);assert.ok(!d.state.inventory.some(x=>x.color==='Roble'));
});

test('gastos: categoría, gasto fijo que se repite y registro mensual',()=>{
  const d=setup();
  const g=applyDatabaseAction(d,'extras',{type:'expense',amount:200000,date:'2026-11-05',note:'Arriendo taller',category:'Arriendo',recurring:true});
  assert.equal(g.data.category,'Arriendo');
  const [tpl]=d.state.extras.recurringExpenses;assert.equal(tpl.lastMonth,'2026-11');
  assert.throws(()=>applyDatabaseAction(d,'extras',{type:'recurring-register',id:tpl.id,date:'2026-11-20'}),/ya está registrado/);
  const dic=applyDatabaseAction(d,'extras',{type:'recurring-register',id:tpl.id,date:'2026-12-05',amount:210000});
  assert.equal(dic.amount,210000);assert.equal(tpl.lastMonth,'2026-12');assert.equal(tpl.amount,210000);
  assert.equal(d.state.extras.expenses.length,2);assert.ok(d.state.extras.expenses.every(e=>e.data.category==='Arriendo'));
  applyDatabaseAction(d,'extras',{type:'recurring-stop',id:tpl.id});assert.equal(tpl.active,false);
  assert.throws(()=>applyDatabaseAction(d,'extras',{type:'recurring-register',id:tpl.id,date:'2027-01-05'}),/ya no existe/);
  const sin=applyDatabaseAction(d,'extras',{type:'expense',amount:5000,date:'2026-12-06',category:'Inventada'});
  assert.equal(sin.data.category,'Otros');assert.equal(sin.data.note,'Otros');
});
