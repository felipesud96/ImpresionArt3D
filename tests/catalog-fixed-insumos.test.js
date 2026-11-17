import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState,currentQuote} from '../server/postgres-state.js';
const code=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function ready(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 return data;
}
test('Punto 5 mantiene empaque separado de insumos fijos y facilita crear materiales',()=>{
 assert.match(code,/field\('Empaque por unidad','packCode'/);
 assert.match(code,/packagingChoices\(state\.packaging\?\.items\|\|\[\]\)/);
 assert.doesNotMatch(code,/\['empaque','insumo'\]\.includes\(x\.kind\)/);
 assert.match(code,/createPackagingMaterial/);
 assert.match(code,/createFixedMaterial/);
 assert.match(code,/fixedSuppliesMarkup\(p,state\.packaging\?\.items\|\|\[\]\)/);
 assert.match(code,/bindFixedSupplies/);
 assert.match(code,/fixedSupplies:readFixedSupplies\(f\)/);
 assert.match(code,/Los extras elegidos por el cliente van en el paso 6/);
});
test('Un insumo fijo se calcula en costo y se reserva al guardar pedido, sin duplicar su coste',()=>{
 const data=ready();
 const insumo=applyDatabaseAction(data,'package-item',{name:'Imán autoadhesivo',kind:'insumo',initial:15,initialUnitCost:70,minimum:0});
 const original=projectDatabaseState(data).packaging.items.find(x=>x.code===insumo.code);
 assert.equal(original.kind,'insumo');
 assert.equal(original.active,true);
 applyDatabaseAction(data,'create-product',{code:'IMAN-FIJO',name:'Adorno con imán',price:2200,hours:1,
  colors:[{color:'Blanco',grams:8}],defaultPackaging:{code:insumo.code,quantityPerUnit:2}});
 const saved=projectDatabaseState(data).products.find(x=>x.code==='IMAN-FIJO');
 assert.equal(saved.packagingUnitCost,140);
 assert.equal(saved.unitCost,saved.filamentCost+saved.electricityUnitCost+140);
 const q=currentQuote(data,{code:saved.code,quantity:3,price:2200,colors:['Blanco'],boleta:'No'});
 assert.equal(q.packagingCost,420);
 assert.equal(q.packaging[0].code,insumo.code);
 assert.equal(q.packaging[0].quantity,6);
 const order=applyDatabaseAction(data,'create-order',{code:saved.code,client:'Cliente real',quantity:3,
  price:2200,colors:['Blanco'],boleta:'No',payment:'Pendiente',status:'Por hacer',date:'2026-11-17'});
 const sale=data.state.sales.find(x=>x.row===order.row);
 assert.equal(sale.packagingCost,420);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===insumo.code).available,9);
 assert.equal(data.lockedCosts[order.row].cost,sale.cost+420);
});
test('El material opcional del paso 6 continúa independiente de un insumo fijo',()=>{
 const data=ready();
 const fixed=applyDatabaseAction(data,'package-item',{name:'Imán fijo',kind:'insumo',initial:10,initialUnitCost:50,minimum:0});
 const optional=applyDatabaseAction(data,'package-item',{name:'Papel fotográfico',kind:'insumo',initial:10,initialUnitCost:250,minimum:0});
 applyDatabaseAction(data,'create-product',{code:'MARCO-FOTO',name:'Marco portafoto',price:3200,hours:1,
  colors:[{color:'Blanco',grams:8}],defaultPackaging:{code:fixed.code,quantityPerUnit:1},
  optionalSupply:{code:optional.code,label:'Con foto impresa',unitsPerSelection:1,pricePerSelection:500}});
 const p=projectDatabaseState(data).products.find(x=>x.code==='MARCO-FOTO');
 assert.equal(p.defaultPackaging.code,fixed.code);
 assert.equal(p.optionalSupply.code,optional.code);
 assert.equal(p.packagingUnitCost,50);
});
