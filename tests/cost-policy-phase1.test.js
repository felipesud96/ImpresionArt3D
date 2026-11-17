import test from 'node:test';
import assert from 'node:assert/strict';
import {recipeCost,orderEstimate,costWithoutRecipeMaterials,nonFilamentUnitCost} from '../public/cost-policy.js';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,projectDatabaseState,applyDatabaseAction,currentQuote} from '../server/postgres-state.js';

const inv=[{color:'Blanco',costPerGram:20}];
const materials=[
 {code:'BOLSA',kind:'empaque',name:'Celofán',unitCost:14},
 {code:'IMAN',kind:'insumo',name:'Imán',unitCost:100},
 {code:'PAPEL',kind:'insumo',name:'Papel fotográfico',unitCost:1200}
];
const recipe={
 code:'PR-1',hours:2,colors:[{color:'Blanco',grams:25}],
 defaultPackaging:{code:'BOLSA',quantityPerUnit:1},
 fixedSupplies:[{code:'IMAN',quantityPerUnit:2},{code:'PAPEL',quantityPerUnit:.25}]
};
test('Una sola receta divide filamento, electricidad, empaque e insumos sin doble cobro',()=>{
 const costs=recipeCost(recipe,inv,materials,{averageWatts:150,clpPerKwh:200});
 assert.deepEqual(costs,{
  filament:500,electricity:60,packaging:14,fixedSupplies:500,packagingAndSupplies:514,
  unitCost:1074,complete:true,missing:[]
 });
 const p={...recipe,filamentCost:costs.filament,packagingUnitCost:costs.packagingAndSupplies,
  unitCost:costs.unitCost,costIncomplete:false};
 assert.equal(costWithoutRecipeMaterials(p),560);
 assert.equal(nonFilamentUnitCost(p),574);
 assert.deepEqual(orderEstimate(p,[{color:'Blanco',grams:50}],2,inv,90),
  {cost:2238,complete:true,missing:[]});
});
test('No mostrar utilidad aparentemente exacta si faltan costos de materiales o de energía',()=>{
 const incomplete=recipeCost(recipe,[],materials.slice(0,1),{averageWatts:0,clpPerKwh:200});
 assert.equal(incomplete.complete,false);
 assert.ok(incomplete.missing.includes('precio del filamento Blanco'));
 assert.ok(incomplete.missing.includes('potencia eléctrica'));
 assert.ok(incomplete.missing.join(';').includes('IMAN'));
 const preview=orderEstimate({unitCost:100,filamentCost:50,costIncomplete:true},
  [{color:'Blanco',grams:4}],1,inv);
 assert.equal(preview.complete,false);
 assert.ok(preview.missing.join(';').includes('receta o costos'));
});
test('Catálogo, cotizador y pedido usan el mismo costo y guardan el histórico',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 const mk=(name,kind,initialUnitCost)=>applyDatabaseAction(data,'package-item',
  {name,kind,initial:100,initialUnitCost,minimum:0}).code;
 const bag=mk('Bolsa de celofán','empaque',14),magnet=mk('Imán redondo','insumo',100);
 applyDatabaseAction(data,'create-product',{
  code:'RECETA-PRUEBA',name:'Marco con imanes',price:4500,hours:2,
  colors:[{color:'Blanco',grams:25}],
  defaultPackaging:{code:bag,quantityPerUnit:1},
  fixedSupplies:[{code:magnet,quantityPerUnit:2}]
 });
 const state=projectDatabaseState(data),p=state.products.find(x=>x.code==='RECETA-PRUEBA');
 const expected=recipeCost(p,state.inventory,state.packaging.items,
  {averageWatts:150,clpPerKwh:200});
 assert.equal(p.unitCost,expected.unitCost);
 assert.equal(p.packagingUnitCost,expected.packagingAndSupplies);
 assert.equal(p.costIncomplete,false);
 const quote=currentQuote(data,{code:p.code,quantity:2,price:4500,colors:['Blanco'],boleta:'No'});
 assert.equal(quote.cost,expected.unitCost*2);
 const estimate=orderEstimate(p,[{color:'Blanco',grams:50}],2,state.inventory);
 assert.equal(estimate.cost,quote.cost);
 const saved=applyDatabaseAction(data,'create-order',{
  client:'Cliente de prueba',date:'2026-11-17',status:'Por hacer',payment:'Pendiente',
  boleta:'No',code:p.code,quantity:2,price:4500,colors:['Blanco']
 });
 const locked=data.lockedCosts[saved.row].cost;
 assert.equal(locked,expected.unitCost*2);
 // Subir el costo de una nueva receta no debe reescribir los pedidos ya confirmados.
 applyDatabaseAction(data,'patch-product',{row:p.row,hours:3});
 assert.equal(data.lockedCosts[saved.row].cost,locked);
});
