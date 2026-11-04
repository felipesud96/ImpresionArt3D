import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateElectricityCost,calculateManufacturingCost,activeElectricityTariff} from '../server/cost-engine.js';
const product={code:'RENO-01',hours:1,colors:[{color:'Blanco',grams:6.8}]};
const inventory=[{color:'Blanco',costPerGram:15}];
const packagingLines=[{code:'BOLSA-01',name:'Bolsa',quantity:1,unitCost:80}];
const printer={averageWatts:150};

test('La luz usa los W promedio y las horas ya guardadas en el producto',()=>{
 assert.deepEqual(calculateElectricityCost({averageWatts:150,hours:1,clpPerKwh:200}),{
  averageWatts:150,hours:1,clpPerKwh:200,consumptionKwh:0.15,costClp:30
 });
});
test('Costo = filamento + empaque + luz, sin agregar extras de Google Sheets',()=>{
 const cost=calculateManufacturingCost({product,inventory,packagingLines,printer,tariff:{clpPerKwh:200,effectiveFrom:'2026-11-01T00:00:00Z'}});
 assert.deepEqual(cost.breakdownPerUnit,{filamentClp:102,packagingClp:80,electricityClp:30,totalClp:212});
 assert.equal(cost.totalClp,212);
 assert.equal(cost.inputsSnapshot.hoursPerUnit,product.hours);
 assert.equal(cost.inputsSnapshot.kwhPerUnit,0.15);
});
test('Las cantidades multiplican el costo total, no las horas por unidad',()=>{
 const cost=calculateManufacturingCost({product,inventory,packagingLines,printer,tariff:{clpPerKwh:200},quantity:3});
 assert.equal(cost.quantity,3);
 assert.equal(cost.totalClp,636);
 assert.equal(cost.inputsSnapshot.hoursPerUnit,1);
});
test('Las alzas tarifarias se aplican solo a la tarifa elegida para cotizaciones nuevas',()=>{
 const rates=[
  {clpPerKwh:200,effectiveFrom:'2026-11-01T00:00:00Z'},
  {clpPerKwh:250,effectiveFrom:'2026-12-01T00:00:00Z'}
 ];
 const oldRate=activeElectricityTariff(rates,'2026-11-15T12:00:00Z');
 const newRate=activeElectricityTariff(rates,'2026-12-15T12:00:00Z');
 const oldSnapshot=calculateManufacturingCost({product,inventory,packagingLines,printer,tariff:oldRate});
 const newSnapshot=calculateManufacturingCost({product,inventory,packagingLines,printer,tariff:newRate});
 assert.equal(oldSnapshot.totalClp,212);
 assert.equal(newSnapshot.totalClp,219.5);
 assert.equal(oldSnapshot.inputsSnapshot.electricityTariff.clpPerKwh,200);
 assert.equal(newSnapshot.inputsSnapshot.electricityTariff.clpPerKwh,250);
});
test('Rechaza configuraciones incompletas para no mostrar electricidad gratis',()=>{
 assert.throws(()=>calculateManufacturingCost({product,inventory,packagingLines,printer,tariff:{}}),/Falta configurar tarifa/);
 assert.throws(()=>calculateElectricityCost({averageWatts:0,hours:1,clpPerKwh:200}),/potencia promedio/);
 assert.throws(()=>calculateManufacturingCost({product:{...product,hours:0},inventory,packagingLines,printer,tariff:{clpPerKwh:200}}),/horas de impresión/);
});
test('Cada color utiliza su costo por gramo y las variantes sus propias horas',()=>{
 const variant={code:'RENO-DORADO',hours:2.5,colors:[{color:'Blanco',grams:5},{color:'Dorado',grams:2}]};
 const result=calculateManufacturingCost({
  product:variant,inventory:[...inventory,{color:'Dorado',costPerGram:25}],packagingLines:[],
  printer,tariff:{clpPerKwh:200}
 });
 assert.equal(result.breakdownPerUnit.filamentClp,125);
 assert.equal(result.breakdownPerUnit.electricityClp,75);
 assert.equal(result.totalClp,200);
});
