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
 assert.equal(state.inventory.find(i=>i.color==='Blanco').available,1384);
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
