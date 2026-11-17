import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {applyDatabaseAction,createImportedState,projectDatabaseState} from '../server/postgres-state.js';
import {recordRecipeVersions,orderRecipeSnapshots,productionTicket,suggestReplenishment,forecastCash13Weeks} from '../public/phase2-operations.js';
import {recordProductionObservation} from '../server/phase2-records.js';

const baseProduct={
 code:'PR-01',hours:1.5,colors:[{color:'Blanco',grams:10}],
 defaultPackaging:{code:'BAG',quantityPerUnit:1},
 fixedSupplies:[{code:'MAG',quantityPerUnit:2}]
};
const ready=()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 return data;
};

test('Versiones de receta: cambios físicos generan historial, precios no',()=>{
 const initial=recordRecipeVersions({},[baseProduct],'2026-11-17T12:00:00Z');
 assert.equal(initial['PR-01'].length,1);
 assert.equal(initial['PR-01'][0].version,1);
 assert.equal(initial['PR-01'][0].source,'first-observed');
 assert.equal(recordRecipeVersions(initial,[{...baseProduct,price:5000}])['PR-01'].length,1);
 const changed=recordRecipeVersions(initial,[{...baseProduct,hours:2}],'2026-11-17T13:00:00Z');
 assert.equal(changed['PR-01'].length,2);
 assert.equal(changed['PR-01'][0].recipe.hours,1.5);
 assert.equal(changed['PR-01'][1].recipe.hours,2);
 const sale={items:[{code:'PR-01',quantity:3,colors:[{color:'Rojo',grams:30}]}]};
 const frozen=orderRecipeSnapshots(sale,initial,[baseProduct]);
 assert.equal(frozen[0].version,1);
 assert.equal(frozen[0].chosenColors[0].color,'Rojo');
 const afterEdit=orderRecipeSnapshots(sale,changed,[{...baseProduct,hours:2}],frozen);
 assert.equal(afterEdit[0].version,1,'una edición del pedido no reemplaza su versión histórica');
 assert.equal(afterEdit[0].recipe.hours,1.5);
});

test('Registrar fabricación es idempotente y jamás modifica stock, ventas ni costos congelados',()=>{
 const data=ready();
 const product={code:'TALLER-01',name:'Objeto prueba',price:2000,hours:1,
  colors:[{color:'Blanco',grams:10}]};
 const created=applyDatabaseAction(data,'create-product',product);
 const order=applyDatabaseAction(data,'create-order',{
  client:'Cliente ficticio',date:'2026-11-17',status:'Por hacer',payment:'Pendiente',
  boleta:'No',code:'TALLER-01',quantity:2,price:2000,colors:['Blanco']
 });
 const snapshot=structuredClone(data.state.sales);
 const inventory=structuredClone(data.state.inventory);
 const locked=structuredClone(data.lockedCosts);
 const event={orderRow:order.row,date:'2026-11-17',actualHours:2.25,actualGrams:23.5,
  failedUnits:1,actualCost:480,note:'Una pieza falló',requestKey:'test-phase2-idempotent'};
 const first=applyDatabaseAction(data,'record-production-observation',event);
 const second=applyDatabaseAction(data,'record-production-observation',event);
 assert.equal(first.id,second.id);
 assert.equal(data.productionObservations.length,1);
 assert.deepEqual(data.state.sales,snapshot);
 assert.deepEqual(data.state.inventory,inventory);
 assert.deepEqual(data.lockedCosts,locked);
 const projected=projectDatabaseState(data);
 const ticket=projected.productionTracking.find(x=>x.orderRow===order.row);
 assert.equal(ticket.estimatedHours,2);
 assert.equal(ticket.actualHours,2.25);
 assert.equal(ticket.failedUnits,1);
 assert.equal(ticket.actualCost,480);
 assert.equal(ticket.costVariance,480-locked[order.row].cost);
 assert.equal(projected.recipeVersions['TALLER-01'].version,1);
 assert.equal(projected.sales.find(x=>x.row===order.row).recipeSnapshots[0].version,1);
 assert.equal(created.row, data.state.products.find(x=>x.code==='TALLER-01').row);
});

test('Observaciones con costo incompleto no inventan una variación financiera',()=>{
 const data=ready();
 const order=data.state.sales.find(x=>x.status!=='Cancelado');
 assert.ok(order,'el demo contiene pedidos');
 const one=recordProductionObservation(data,{orderRow:order.row,date:'2026-11-17',
  actualHours:1,actualGrams:12,failedUnits:0,actualCost:100,requestKey:'first-event-001'});
 recordProductionObservation(data,{orderRow:order.row,date:'2026-11-17',
  actualHours:2,actualGrams:15,failedUnits:1,requestKey:'second-event-002'});
 const ticket=productionTicket(order,{cost:1000},data.productionObservations);
 assert.equal(ticket.actualCost,null);
 assert.equal(ticket.costVariance,null);
 assert.equal(ticket.actualHours,3);
 assert.equal(ticket.failedUnits,1);
 assert.equal(one.actualCost,100);
});

test('Validación evita fechas imposibles, materiales o costos negativos y observaciones vacías',()=>{
 const data=ready(),order=data.state.sales.find(x=>x.status!=='Cancelado');
 const base={orderRow:order.row,date:'2026-11-17',actualHours:1,
  actualGrams:0,failedUnits:0,requestKey:'test-key-valid-01'};
 assert.throws(()=>recordProductionObservation(data,{...base,date:'2026-02-30'}),/Fecha inválida/);
 assert.throws(()=>recordProductionObservation(data,{...base,actualGrams:-1}),/Revisa gramos/);
 assert.throws(()=>recordProductionObservation(data,{...base,actualHours:0}),/Registra horas/);
 assert.throws(()=>recordProductionObservation(data,{...base,failedUnits:1.5}),/entero/);
 assert.throws(()=>recordProductionObservation(data,{...base,requestKey:'no'}),/Identificador/);
 const cancelled=structuredClone(order);cancelled.row=900;cancelled.status='Cancelado';
 data.state.sales.push(cancelled);
 assert.throws(()=>recordProductionObservation(data,{...base,orderRow:900}),/cancelados/);
});

test('Reposición estima consumo de entregas, no duplicando reservas en disponible',()=>{
 const state={
  sales:[
   {date:'2026-11-01',status:'Entregado',colors:[{color:'Blanco',grams:600}],packaging:[{code:'BAG',quantity:4}]},
   {date:'2026-11-08',status:'Por hacer',colors:[{color:'Blanco',grams:5000}],packaging:[{code:'BAG',quantity:200}]},
   {date:'2026-08-01',status:'Entregado',colors:[{color:'Blanco',grams:900}],packaging:[{code:'BAG',quantity:50}]}
  ],
  inventory:[{color:'Blanco',available:50,minimum:20}],
  packaging:{items:[{kind:'empaque',code:'BAG',name:'Celofán',available:2,minimum:3,active:true},
   {kind:'insumo',code:'MAG',name:'Imán',available:0,minimum:0,active:true}]}
 };
 const x=suggestReplenishment(state,{today:'2026-11-17',historyDays:60,leadDays:14,coverDays:30});
 const white=x.find(row=>row.name==='Blanco'),bag=x.find(row=>row.name==='Celofán');
 assert.equal(white.consumed,600);
 assert.equal(white.daily,10);
 assert.equal(white.suggested,410);
 assert.equal(bag.consumed,4);
 assert.ok(bag.suggested>0);
 assert.equal(x.some(row=>row.name==='Imán'),false,'sin historial ni mínimo no se inventan compras');
});

test('Flujo de 13 semanas proyecta solo cobros pendientes con fecha y con supuestos explícitos',()=>{
 const state={sales:[
  {status:'Por hacer',balance:100000,delivery:'2026-11-20'},
  {status:'Por hacer',balance:200000,delivery:'2026-12-02'},
  {status:'Entregado',balance:0,delivery:'2026-11-21'},
  {status:'Por hacer',balance:80000,delivery:''},
  {status:'Por hacer',balance:50000,delivery:'2026-11-10'},
  {status:'Cancelado',balance:90000,delivery:'2026-11-19'}
 ]};
 const model=forecastCash13Weeks(state,{today:'2026-11-17',openingCash:30000,weeklyOutflow:10000,collectionRate:50});
 assert.equal(model.weeks.length,13);
 assert.equal(model.knownReceivables,300000);
 assert.equal(model.overdueReceivables,50000);
 assert.equal(model.undatedReceivables,80000);
 assert.equal(model.weeks[0].inflow,50000);
 assert.equal(model.weeks[2].inflow,100000);
 assert.equal(model.projectedEnd,30000+150000-130000);
 assert.equal(model.incomplete,true);
 assert.match(model.notice,/No incluye cuotas/);
});
