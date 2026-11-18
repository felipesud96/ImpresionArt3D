import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {applyDatabaseAction,createImportedState,projectDatabaseState} from '../server/postgres-state.js';
import {productionTicket} from '../public/phase2-operations.js';

function setup(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 applyDatabaseAction(data,'create-product',{
  code:'CONFIRM-TEST',name:'Objeto de laminador',price:3000,hours:1.25,
  colors:[{color:'Blanco',grams:14.5}]
 });
 const created=applyDatabaseAction(data,'create-order',{
  client:'Cliente de pruebas',date:'2026-11-18',status:'Por hacer',payment:'Pendiente',
  boleta:'No',code:'CONFIRM-TEST',quantity:2,price:3000,colors:['Blanco']
 });
 return {data,row:created.row};
}

test('Confirmar según ficha toma solo previsiones del servidor y no necesita reescribir valores',()=>{
 const {data,row}=setup();
 const sale=data.state.sales.find(x=>x.row===row);
 const ticket=productionTicket(sale,data.lockedCosts[row],[]);
 assert.equal(ticket.estimatedHours,2.5);
 assert.equal(ticket.estimatedGrams,29);
 const inventoryBefore=structuredClone(data.state.inventory);
 const salesBefore=structuredClone(data.state.sales);
 const costsBefore=structuredClone(data.lockedCosts);
 const paymentsBefore=structuredClone(data.state.extras.payments);
 const result=applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'slicer-confirm-test-01',
  actualHours:9999,actualGrams:999999,actualCost:123456 // ignorar valores enviados por navegador
 });
 assert.equal(result.source,'slicer-confirmed');
 assert.equal(result.actualHours,2.5);
 assert.equal(result.actualGrams,29);
 assert.equal(result.failedUnits,0);
 assert.equal(result.actualCost,null);
 assert.equal(data.productionObservations.length,1);
 assert.deepEqual(data.state.inventory,inventoryBefore);
 assert.deepEqual(data.state.sales,salesBefore);
 assert.deepEqual(data.lockedCosts,costsBefore);
 assert.deepEqual(data.state.extras.payments,paymentsBefore);
 const projected=projectDatabaseState(data);
 const recorded=projected.productionTracking.find(x=>x.orderRow===row);
 assert.equal(recorded.actualHours,recorded.estimatedHours);
 assert.equal(recorded.actualGrams,recorded.estimatedGrams);
 assert.equal(recorded.actualCost,null,'Nunca presentar costo presupuestado como gasto medido');
 assert.equal(recorded.costVariance,null);
 assert.equal(recorded.observations[0].source,'slicer-confirmed');
});

test('La confirmación es idempotente; evita duplicar un pedido con nuevas solicitudes',()=>{
 const {data,row}=setup();
 const first=applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'slicer-confirm-idempotent'
 });
 const second=applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'slicer-confirm-idempotent'
 });
 assert.equal(first.id,second.id);
 assert.equal(data.productionObservations.length,1);
 assert.throws(()=>applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'another-confirm-key-22'
 }),/ya tiene registros/);
 assert.equal(data.productionObservations.length,1);
});

test('Un registro manual existente nunca se suma con otra confirmación de todos los valores',()=>{
 const {data,row}=setup();
 applyDatabaseAction(data,'record-production-observation',{
  orderRow:row,requestKey:'manual-production-0001',date:'2026-11-18',
  actualHours:1.25,actualGrams:14.5,failedUnits:0
 });
 assert.throws(()=>applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'slicer-confirm-duplicate'
 }),/ya tiene registros/);
 assert.equal(data.productionObservations.length,1);
});

test('Pedidos sin datos fiables o cancelados no se confirman automáticamente',()=>{
 const {data,row}=setup();
 const original=data.state.sales.find(x=>x.row===row);
 const saved=original.totalGrams;
 original.totalGrams=0;original.colors=[];
 assert.throws(()=>applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'slicer-confirm-no-grams'
 }),/no tiene tiempo y gramos previstos/);
 original.totalGrams=saved;
 original.status='Cancelado';
 assert.throws(()=>applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'slicer-confirm-cancelled'
 }),/cancelado/);
 assert.equal(data.productionObservations?.length||0,0);
});

test('Identificador de solicitud inválido o pedido inexistente es rechazado',()=>{
 const {data,row}=setup();
 assert.throws(()=>applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:row,requestKey:'x'
 }),/Identificador/);
 assert.throws(()=>applyDatabaseAction(data,'confirm-production-plan',{
  orderRow:99999,requestKey:'slicer-non-existent-01'
 }),/Pedido no encontrado/);
});
