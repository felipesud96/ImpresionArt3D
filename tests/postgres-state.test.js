import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,projectDatabaseState,applyDatabaseAction,currentQuote} from '../server/postgres-state.js';

const setup=()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 data.state.extras={payments:[],savings:[],expenses:[],cashByMonth:{}};
 return data;
};
test('El modo PostgreSQL conserva productos, pedidos y stock importados',()=>{
 const imported=setup(),state=projectDatabaseState(imported);
 assert.equal(state.products.length,4);
 assert.equal(state.sales.length,3);
 assert.equal(state.dataBackend,'postgres');
 assert.equal(state.sheetUrl,undefined);
 assert.equal(state.inventory.find(i=>i.color==='Blanco').available,1432);
});
test('La potencia y tarifa son configurables, sin modificar las horas de los productos',()=>{
 const data=setup();applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 const current=projectDatabaseState(data),p=current.products.find(x=>x.code==='DEMO-002');
 assert.equal(p.hours,1.5);assert.equal(p.unitCost,p.filamentCost+45);
});
test('Cada pedido nuevo guarda costo histórico y el saldo',()=>{
 const data=setup();applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 const before=data.state.sales.length;
 const r=applyDatabaseAction(data,'create-order',{code:'DEMO-002',client:'Cliente',date:'2026-11-04',quantity:2,price:6500,colors:['Rojo','Blanco'],boleta:'No',status:'Por hacer',payment:'Pendiente'});
 assert.equal(data.state.sales.length,before+1);
 assert.equal(r.row,9);
 assert.ok(data.lockedCosts[9]);
 assert.equal(data.lockedCosts[9].electricity.averageWatts,150);
 const last=data.state.sales[0];assert.equal(last.balance,13000);
 const old=data.lockedCosts[9].cost;
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-05',clpPerKwh:300});
 assert.equal(data.lockedCosts[9].cost,old);
});
test('Cotizador nuevo exige una tarifa válida en lugar de inventar costo eléctrico cero',()=>{
 const data=setup();
 assert.throws(()=>currentQuote(data,{code:'DEMO-001',quantity:1,price:4500,colors:['Blanco','Dorado'],boleta:'No'}),/Configura potencia/);
});
test('Se pueden registrar abonos y gastos sin usar Sheets',()=>{
 const data=setup();
 data.state.sales[0].balance=9000;data.state.sales[0].paidAmount=0;data.state.sales[0].payment='Pendiente';
 applyDatabaseAction(data,'extras',{type:'payment',orderRow:6,amount:1000,date:'2026-11-04'});
 assert.equal(data.state.sales[0].payment,'Abono');
 assert.equal(data.state.sales[0].balance,8000);
 applyDatabaseAction(data,'extras',{type:'expense',amount:300,date:'2026-11-04',note:'Transporte'});
 assert.equal(data.state.extras.expenses[0].amount,300);
});

test('Se edita un producto legado sin cambiar su código histórico',()=>{
 const data=setup();
 data.state.products[0].code='Esfera Reno #1';
 const result=applyDatabaseAction(data,'patch-product',{row:6,name:'Esfera Reno actualizada',price:6000,hours:1,
  dimensions:'8 cm',colors:[{color:'Blanco',grams:20}],magnets:0,extras:0});
 assert.equal(result.row,6);
 assert.equal(data.state.products[0].code,'Esfera Reno #1');
 assert.equal(data.state.products[0].name,'Esfera Reno actualizada');
});
test('La compra nueva actualiza el costo por gramo sin modificar lotes originales',()=>{
 const data=setup();
 const before=data.state.inventory.find(i=>i.color==='Blanco').costPerGram;
 assert.equal(before,15);
 applyDatabaseAction(data,'create-purchase',{category:'Filamento',color:'Blanco',supplier:'Proveedor',
  date:'2026-11-04',rolls:1,gramsPerRoll:1000,total:10000,received:true,boleta:'No'});
 const state=projectDatabaseState(data);
 assert.equal(state.inventory.find(i=>i.color==='Blanco').costPerGram,13);
});
test('El monto de ahorro importado permanece al registrar un depósito nuevo',()=>{
 const data=setup();data.state.goal.initialSaved=50000;data.state.goal.actualSaved=80000;
 data.openingSavingsAdjustment=30000;
 const before=projectDatabaseState(data).goal.actualSaved;
 assert.equal(before,80000);
 applyDatabaseAction(data,'extras',{type:'saving',kind:'Depósito',amount:10000,date:'2026-11-04'});
 assert.equal(projectDatabaseState(data).goal.actualSaved,90000);
});
test('Una tarifa futura no bloquea la pantalla de Configuración ni inventa un costo vigente',()=>{
 const data=setup();
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2030-01-01',clpPerKwh:300});
 assert.equal(projectDatabaseState(data).products.length,4);
 assert.throws(()=>currentQuote(data,{code:'DEMO-001',quantity:1,price:4500,colors:['Blanco','Dorado'],boleta:'No'}),/Configura potencia/);
});

test('Precio de producto incluye empaque predeterminado y no lo cuenta dos veces',()=>{
 const data=setup();
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 const pkg=applyDatabaseAction(data,'package-item',{name:'Bolsa',initial:10,initialUnitCost:80,minimum:0});
 applyDatabaseAction(data,'create-product',{code:'ESFERA-RENO',name:'Esfera Reno',price:1500,
  hours:1,colors:[{color:'Blanco',grams:6.8}],
  defaultPackaging:{code:pkg.code,quantityPerUnit:1}});
 const product=projectDatabaseState(data).products.find(p=>p.code==='ESFERA-RENO');
 assert.equal(product.filamentCost,102);
 assert.equal(product.packagingUnitCost,80);
 assert.equal(product.electricityUnitCost,30);
 assert.equal(product.unitCost,212);
 const q=currentQuote(data,{code:product.code,quantity:2,price:1500,colors:['Blanco'],boleta:'No',hoursPerDay:10});
 assert.equal(q.materialCost,204);
 assert.equal(q.otherCost,60);
 assert.equal(q.packagingCost,160);
 assert.equal(q.cost,424);
 const record=applyDatabaseAction(data,'create-order',{code:product.code,client:'Prueba',date:'2026-11-04',
  quantity:2,price:1500,colors:['Blanco'],boleta:'No',status:'Por hacer',payment:'Pendiente'});
 const newOrder=data.state.sales.find(s=>s.row===record.row);
 assert.equal(newOrder.packagingCost,160);
 assert.equal(data.lockedCosts[record.row].cost,424);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===pkg.code).available,8);
});
