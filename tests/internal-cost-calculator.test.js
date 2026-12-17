import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,projectDatabaseState,applyDatabaseAction} from '../server/postgres-state.js';
import {normalizeCostDraft,calculateCostDraft,defaultCostDraft,referenceElectricity,saveCostSimulation,deleteCostSimulation} from '../public/cost-calculator.js';

const state={
 dataBackend:'postgres',settings:{iva:.19},
 inventory:[{color:'Blanco',costPerGram:20,available:1000}],
 packaging:{items:[
  {code:'BAG',name:'Bolsa celofán',kind:'empaque',unitCost:14,active:true,available:100},
  {code:'MAG',name:'Imanes',kind:'insumo',unitCost:100,active:true,available:10}
 ]},energy:{averageWatts:150,tariffs:[{effectiveFrom:'2026-11-01T00:00:00Z',clpPerKwh:200}]}
};
const input={
 title:'Producto nuevo',color:'Blanco',grams:50,hours:3,quantity:2,watts:150,tariff:200,
 materials:[{code:'BAG',quantity:1},{code:'MAG',quantity:2}],laborCost:300,otherCost:150,
 margin:40,boleta:true,candidatePrice:3500,scrapRate:0
};

test('Usa los costos registrados de filamento, energía, empaque e insumos',()=>{
 const result=calculateCostDraft(state,input);
 assert.equal(result.breakdown.filament,1000);
 assert.equal(result.breakdown.electricity,90);
 assert.equal(result.breakdown.packaging,14);
 assert.equal(result.breakdown.fixedSupplies,200);
 assert.equal(result.unitCost,1754);
 assert.equal(result.quantityCost,3508);
 assert.equal(result.recommended,3500);
 assert.equal(result.breakEven,2100);
 assert.equal(result.recommendedProfit.contribution,1187.18);
 assert.equal(result.candidateProfit.margin,40.36);
 assert.equal(result.complete,true);
 assert.equal(result.comparison.length,3);
 assert.deepEqual(result.comparison.map(x=>x.margin),[30,40,50]);
});
test('El margen sobre venta neta y el IVA opcional no se confunden con un recargo sobre costos',()=>{
 const withBoleta=calculateCostDraft(state,input);
 const without=calculateCostDraft(state,{...input,boleta:false});
 assert.equal(withBoleta.recommended,3500);
 assert.equal(without.recommended,3000);
 assert.equal(without.recommendedProfit.net,3000);
 assert.equal(without.recommendedProfit.margin,41.53);
});
test('Fallas agregan una provisión sin modificar cantidades de inventario',()=>{
 const before=structuredClone(state);
 const result=calculateCostDraft(state,{...input,scrapRate:10});
 assert.equal(result.failAllowance,144.89);
 assert.equal(result.unitCost,1898.89);
 assert.deepEqual(state,before);
});
test('Los costos manuales por gramo no editan el filamento registrado y la falta de tarifa se advierte',()=>{
 const newCost=calculateCostDraft(state,{...input,manualGramCost:25});
 assert.equal(newCost.breakdown.filament,1250);
 assert.equal(state.inventory[0].costPerGram,20);
 const missing=calculateCostDraft(state,{...input,tariff:null});
 assert.equal(missing.complete,false);
 assert.ok(missing.missing.includes('tarifa eléctrica'));
 assert.equal(missing.recommended,null);
 const unknown=calculateCostDraft(state,{...input,color:'__manual__',manualGramCost:30});
 assert.equal(unknown.complete,true);
});
test('Valores inválidos, materiales duplicados y dos empaques son rechazados',()=>{
 assert.throws(()=>normalizeCostDraft({...input,quantity:2.5}),/entero/);
 assert.throws(()=>normalizeCostDraft({...input,margin:100}),/margen/);
 assert.throws(()=>normalizeCostDraft({...input,grams:-1}),/gramos/);
 assert.throws(()=>calculateCostDraft(state,{...input,materials:[{code:'MAG',quantity:1},{code:'MAG',quantity:1}]}),/mismo material/);
 assert.throws(()=>calculateCostDraft(state,{...input,materials:[{code:'INEXISTENTE',quantity:1}]}),/ya no existe/);
 const doubleState={...state,packaging:{items:[...state.packaging.items,{code:'BOX',kind:'empaque',name:'Caja',unitCost:30}]}};
 assert.throws(()=>calculateCostDraft(doubleState,{...input,materials:[
  {code:'BAG',quantity:1},{code:'BOX',quantity:1}
 ]}),/máximo un empaque/);
});
test('Escenarios guardados preservan su snapshot aunque los costos futuros suban',()=>{
 const data={state:{},costSimulations:[]};
 const previous=structuredClone(state);
 const saved=saveCostSimulation(data,input,{referenceState:state,newId:'sim-test-000001',now:'2026-11-23T12:00:00Z'});
 assert.equal(saved.snapshot.unitCost,1754);
 const increased={...state,inventory:[{color:'Blanco',costPerGram:30}]};
 assert.equal(calculateCostDraft(increased,saved.input).unitCost,2254);
 assert.equal(data.costSimulations[0].snapshot.unitCost,1754);
 const second=saveCostSimulation(data,{...input,hours:4},
  {referenceState:state,id:saved.id,now:'2026-11-23T13:00:00Z'});
 assert.equal(second.id,saved.id);
 assert.equal(data.costSimulations.length,1);
 assert.equal(second.createdAt,saved.createdAt);
 assert.equal(second.snapshot.unitCost,1784);
 assert.throws(()=>saveCostSimulation(data,{...input,watts:null},
  {referenceState:state,newId:'sim-test-000002'}),/Completa los datos/);
 assert.deepEqual(state,previous);
 const removed=deleteCostSimulation(data,saved.id);
 assert.equal(removed.deleted,true);
 assert.equal(data.costSimulations.length,0);
});
test('La API actual almacena simulaciones con estado PostgreSQL sin generar pedidos ni descontar stock',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 const projected=projectDatabaseState(data);
 const inv=projected.inventory.find(x=>x.costPerGram>0);
 assert.ok(inv);
 const before={sales:structuredClone(data.state.sales),inventory:structuredClone(data.state.inventory),
  purchases:structuredClone(data.state.purchases),lockedCosts:structuredClone(data.lockedCosts)};
 const trial={...input,color:inv.color,grams:20,materials:[],boleta:false};
 const saved=applyDatabaseAction(data,'save-cost-simulation',{input:trial});
 assert.ok(saved.id);
 assert.equal(projectDatabaseState(data).costSimulations.length,1);
 assert.equal(projectDatabaseState(data).costSimulations[0].snapshot.unitCost>0,true);
 assert.deepEqual(data.state.sales,before.sales);
 assert.deepEqual(data.state.inventory,before.inventory);
 assert.deepEqual(data.state.purchases,before.purchases);
 assert.deepEqual(data.lockedCosts,before.lockedCosts);
 const deleted=applyDatabaseAction(data,'delete-cost-simulation',{id:saved.id});
 assert.equal(deleted.deleted,true);
 assert.equal(projectDatabaseState(data).costSimulations.length,0);
});
test('El formulario nuevo usa un preset sin realizar un guardado automático',async()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/case 'new-product':return openModal\('product'\)/);
 assert.match(app,/context\.costPreset/);
 assert.match(app,/fixedSuppliesMarkup\(seed/);
 assert.match(app,/price:input\.candidatePrice>0/);
 assert.match(app,/calculadora:\(\)=>costCalculatorPage/);
 const {NAV}=await import('../public/navigation.js');
 assert.ok(NAV.some(([route,label])=>route==='calculadora'&&label==='Calculadora de costos'));
});
test('La electricidad usa la última tarifa vigente, no una tarifa futura',()=>{
 const initial=referenceElectricity(state,'2026-11-23');
 assert.deepEqual(initial,{watts:150,tariff:200});
 const change={...state,energy:{averageWatts:160,tariffs:[
  ...state.energy.tariffs,{effectiveFrom:'2027-01-01T00:00:00Z',clpPerKwh:500}
 ]}};
 assert.equal(referenceElectricity(change,'2026-11-23').tariff,200);
 assert.equal(referenceElectricity(change,'2027-02-01').tariff,500);
 assert.equal(defaultCostDraft(change).margin,40);
});
