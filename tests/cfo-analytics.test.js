import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {buildCfoInsights,simulateProduct,optimizeMix,updateOperations,deleteOperation,validateOperation,localOperations,writeOperations} from '../public/cfo-analytics.js';
import {cfoAnalyticsMarkup,cfoOperationModal} from '../public/cfo-analytics-view.js';

const product={code:'A',name:'Esfera 7cm',baseCode:'A',price:3000,unitCost:600,hours:.5,active:true};
const sales=[
 {row:7,date:'2026-11-10',status:'Entregado',payment:'Pagado',gross:6000,net:6000,packagingCost:0,
  items:[{code:'A',product:'Esfera 7cm',quantity:2,subtotal:6000,productionCost:1200,totalGrams:50,hours:1,
   optionalSupply:{saleAmount:500}}]},
 {row:8,date:'2026-11-11',status:'Cancelado',gross:99999,net:99999,quantity:50,code:'A'},
];
const quoteDrafts=[
 {id:'Q1',code:'A',status:'Enviada',total:3000},
 {id:'Q2',code:'A',status:'Aceptada',total:3000,acceptedOrderRow:7},
 {id:'Q3',code:'A',status:'Rechazada',total:3000},
 {id:'Q4',code:'A',status:'Borrador',total:3000}
];
test('CFO: por hora y gramo usan los costos y horas históricos de pedido',()=>{
 const result=buildCfoInsights({products:[product],sales,quoteDrafts},{period:'all',group:'variant'});
 assert.equal(result.products.length,1);
 assert.equal(result.products[0].profit,4800);
 assert.equal(result.products[0].printHours,1);
 assert.equal(result.products[0].contributionHour,4800);
 assert.equal(result.products[0].contributionGram,96);
 assert.equal(result.products[0].personalizationRevenue,500);
 assert.equal(result.quotes.accepted,1);
 assert.equal(result.quotes.acceptanceRate,1/3);
 assert.equal(result.quotes.sent,3);
 assert.equal(result.quotes.pending,1);
 assert.equal(result.months[0].units,2);
 assert.equal(result.months[0].orders,1);
 assert.equal(result.share80,1);
});
test('CFO: sin costo u horas no se inventan ranking ni contribuciones',()=>{
 const x=buildCfoInsights({products:[{...product,hours:0}],sales:[{row:7,date:'2026-11-11',status:'Entregado',quantity:1,code:'A',product:'Esfera',gross:3000,net:3000}],quoteDrafts:[]},{});
 assert.equal(x.products[0].contributionHour,null);
 assert.equal(x.products[0].contributionGram,null);
 assert.equal(x.quadrants.unknown.length,1);
 assert.equal(x.pareto.length,0);
});
test('CFO: simulador considera demanda y capacidad sin modificar catálogo',()=>{
 const input={price:3000,unitCost:600,hours:.5,monthlyUnits:40,capacityHours:10};
 const a=simulateProduct(input);
 assert.equal(a.feasibleUnits,20);
 assert.equal(a.monthlyContribution,48000);
 assert.equal(a.feasible,false);
 const b=simulateProduct({...input,priceChangePct:10,volumeChangePct:-20,failRatePct:20,laborPerUnit:100});
 assert.equal(b.price,3300);
 assert.equal(b.units,32);
 assert.ok(b.feasibleUnits<=20);
 assert.ok(b.contributionPerUnit<3300);
 assert.deepEqual(input,{price:3000,unitCost:600,hours:.5,monthlyUnits:40,capacityHours:10});
});
test('CFO: planificador no supera las horas de impresora ni la demanda',()=>{
 const m=optimizeMix([
  {code:'fast',name:'Rápido',hours:.5,contribution:2400,demand:10},
  {code:'slow',name:'Lento',hours:2,contribution:4000,demand:10}
 ],6);
 assert.equal(m.plan[0].code,'fast');
 assert.equal(m.plan[0].units,10);
 assert.equal(m.plan[1]?.units,undefined);
 assert.equal(m.usedHours,5);
 assert.ok(m.usedHours<=6);
 assert.ok(m.contribution>=0);
});
test('CFO: la matriz estrella distingue alta demanda y alto retorno sin adivinar métricas faltantes',()=>{
 const rows=[
  {row:6,date:'2026-11-02',status:'Entregado',gross:6000,net:6000,quantity:2,code:'A',product:'Esfera',cost:1200,hours:1,totalGrams:50},
  {row:7,date:'2026-11-04',status:'Entregado',gross:8000,net:8000,quantity:1,code:'B',product:'Figura',cost:3000,hours:4,totalGrams:150}
 ];
 const x=buildCfoInsights({products:[product,{code:'B',name:'Figura',baseCode:'B',hours:4}],sales:rows,quoteDrafts:[]},{group:'variant'});
 assert.equal(x.products.length,2);
 assert.equal(x.quadrants.star.length,1);
 assert.equal(x.quadrants.review.length,1);
 assert.ok(x.recommendations.some(r=>r.type==='prioritize'));
});
test('Operaciones de planta: validación, actualización y eliminación independientes de ventas',()=>{
 const products=[product];
 const original={code:'A',date:'2026-11-12',quantity:10,actualHours:5.5,failedUnits:2,wasteGrams:18,laborCost:2500};
 const one=updateOperations([],original,products);
 assert.equal(one.records.length,1);
 const change=updateOperations(one.records,{...one.entry,failedUnits:1},products);
 assert.equal(change.records.length,1);
 assert.equal(change.entry.failedUnits,1);
 assert.equal(deleteOperation(change.records,one.entry.id).length,0);
 assert.throws(()=>validateOperation({...original,failedUnits:11},products),/fallidas/);
 assert.throws(()=>validateOperation({...original,laborCost:-1},products),/mano de obra/);
});
test('Registros de taller se guardan en PostgreSQL sin alterar el stock ni los pedidos',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 const before=projectDatabaseState(data);
 const product=before.products.find(x=>x.code&&!x.isBase);
 const item=applyDatabaseAction(data,'save-cfo-operation',{
  code:product.code,date:'2026-11-17',quantity:4,actualHours:6,failedUnits:1,wasteGrams:14,laborCost:1000
 });
 const after=projectDatabaseState(data);
 assert.equal(after.cfoOperations.length,1);
 assert.equal(after.cfoOperations[0].id,item.id);
 assert.deepEqual(after.sales,before.sales);
 assert.deepEqual(after.inventory,before.inventory);
 applyDatabaseAction(data,'delete-cfo-operation',{id:item.id});
 assert.equal(projectDatabaseState(data).cfoOperations.length,0);
});
test('Sheets: operaciones se mantienen en el navegador local con aviso visible',()=>{
 const data=new Map();
 const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 writeOperations(storage,[{id:'A',code:'A',quantity:3}]);
 assert.equal(localOperations(storage).length,1);
 const view=cfoAnalyticsMarkup({products:[product],sales,quoteDrafts:[],dataBackend:'sheets'},{},{},[],{esc:String,clp:x=>'$'+x});
 assert.match(view,/Almacenamiento solo en este navegador/);
});
test('Vista CFO incluye todas las áreas, formulario y controles del escenario',()=>{
 const state={...makeDemoStore().snapshot(),dataBackend:'postgres',quoteDrafts};
 const markup=cfoAnalyticsMarkup(state,{period:'all',group:'product'},{},[],{esc:String,clp:x=>'$'+x});
 for(const label of ['Centro de decisiones CFO','Productos estrella','Ranking industrial','Pareto','Simulador de precios','Planificador de capacidad','Tendencias','Conversión de cotizaciones','Datos reales del taller','Recomendaciones'])assert.ok(markup.includes(label),label);
 assert.match(markup,/data-cfo-scenario="priceChangePct"/);
 assert.match(markup,/data-action="cfo-operation-new"/);
 const modal=cfoOperationModal(state);
 assert.match(modal.form,/name="actualHours"/);
 assert.match(modal.form,/name="failedUnits"/);
 assert.match(modal.form,/name="laborCost"/);
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/recordCfoOperation/);
 assert.match(app,/cfoAnalyticsMarkup/);
});
