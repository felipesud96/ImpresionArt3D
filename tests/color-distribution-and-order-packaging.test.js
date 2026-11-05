import test from 'node:test';
import assert from 'node:assert/strict';
import {buildColorDistribution,summarizeOrderItemColors,renderMultiOrderForm} from '../public/order-lines.js';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';

const palette=['Blanco','Rojo','Amarillo','Azul'];
test('Cuatro esferas blancas: una línea sin cambiar la receta del Catálogo',()=>{
 const lines=buildColorDistribution({
  code:'ESFERA',quantity:4,price:1500,mode:'same',colors:['Blanco'],
  recipeParts:1,availableColors:palette
 });
 assert.deepEqual(lines,[{code:'ESFERA',quantity:4,price:1500,colors:['Blanco']}]);
});
test('Cuatro esferas repartidas: 2 blancas, una roja, una amarilla',()=>{
 const lines=buildColorDistribution({
  code:'ESFERA',quantity:4,price:1500,mode:'mixed',
  groups:[{color:'Blanco',quantity:2},{color:'Rojo',quantity:1},{color:'Amarillo',quantity:1}],
  recipeParts:1,availableColors:palette
 });
 assert.equal(lines.length,3);
 assert.equal(lines.reduce((sum,x)=>sum+x.quantity,0),4);
 assert.deepEqual(lines.map(x=>x.colors[0]),['Blanco','Rojo','Amarillo']);
 assert.equal(lines.reduce((sum,x)=>sum+x.price*x.quantity,0),6000);
 const summary=summarizeOrderItemColors(lines.map(x=>({
  ...x,unitPrice:x.price,product:'Esfera campana',subtotal:x.quantity*x.price,
  totalGrams:11*x.quantity,colors:[{color:x.colors[0],grams:x.quantity*11}]
 })));
 assert.equal(summary.length,1);
 assert.deepEqual(summary[0].colors,[
  {color:'Blanco',quantity:2},{color:'Rojo',quantity:1},{color:'Amarillo',quantity:1}
 ]);
 assert.equal(summary[0].grams,44);
});
test('Impide guardar cantidades incompletas, sobrantes, repetidas o incorrectas',()=>{
 const base={code:'ESFERA',quantity:4,price:1500,mode:'mixed',recipeParts:1,availableColors:palette};
 for(const groups of [
  [{color:'Blanco',quantity:2},{color:'Rojo',quantity:1}],
  [{color:'Blanco',quantity:4},{color:'Rojo',quantity:1}],
  [{color:'Blanco',quantity:2},{color:'Blanco',quantity:2}],
  [{color:'Blanco',quantity:3},{color:'Rojo',quantity:1.5}],
  [{color:'Verde no registrado',quantity:4}]
 ])assert.throws(()=>buildColorDistribution({...base,groups}));
});
test('Receta de varias partes no se confunde con color final de cada unidad',()=>{
 assert.throws(()=>buildColorDistribution({
  code:'BICOLOR',quantity:3,price:2000,mode:'mixed',recipeParts:2,
  availableColors:palette,groups:[{color:'Rojo',quantity:3}]
 }),/varios colores/);
 const normal=buildColorDistribution({
  code:'BICOLOR',quantity:3,price:2000,mode:'same',recipeParts:2,
  availableColors:palette,colors:['Blanco','Rojo']
 });
 assert.deepEqual(normal[0].colors,['Blanco','Rojo']);
});
test('Formulario incluye secciones para cliente, colores y resumen',()=>{
 const field=(label,name)=>'<label><span>'+label+'</span><input name="'+name+'"></label>';
 const html=renderMultiOrderForm({}, {},{field,numberField:field,submitFooter:label=>'<button>'+label+'</button>',today:()=>'2026-11-05'});
 assert.match(html,/Productos y colores/);
 assert.match(html,/multiOrderLines/);
 assert.match(html,/Cliente y entrega/);
 assert.match(html,/Precio final y resumen/);
});

const setup=()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{clpPerKwh:250,effectiveFrom:'2026-01-01'});
 const pack=applyDatabaseAction(data,'package-item',{
  name:'Bolsa Celofán 10x15 cm',initial:50,initialUnitCost:14,minimum:0
 });
 applyDatabaseAction(data,'patch-product',{row:9,defaultPackaging:{code:pack.code,quantityPerUnit:1}});
 return {data,code:pack.code};
};
test('Pedido repartido actualiza stock por color, costos, resumen y empaques; cambiar 4 bolsas por 1 no duplica compra',()=>{
 const {data,code}=setup();
 const beforePurchases=data.state.purchases.length;
 const items=[
  {code:'DEMO-004',quantity:2,price:1500,colors:['Azul']},
  {code:'DEMO-004',quantity:1,price:1500,colors:['Rojo']},
  {code:'DEMO-004',quantity:1,price:1500,colors:['Blanco']}
 ];
 const created=applyDatabaseAction(data,'create-order',{
  items,client:'Cliente',date:'2026-11-05',boleta:'No',status:'Por hacer',
  payment:'Pendiente',rushFee:0
 });
 const sale=data.state.sales.find(s=>s.row===created.row);
 assert.equal(sale.gross,6000);
 assert.equal(sale.quantity,4);
 assert.equal(sale.items.length,3);
 assert.equal(sale.totalGrams,168);
 assert.deepEqual(sale.colors.map(c=>[c.color,c.grams]),
  [['Azul',84],['Rojo',42],['Blanco',42]]);
 const projected=projectDatabaseState(data);
 assert.equal(projected.packaging.items.find(x=>x.code===code).reserved,4);
 assert.equal(projected.inventory.find(x=>x.color==='Azul').reserved>=84,true);
 const beforeCost=sale.packagingCost;
 const beforeProfit=sale.profitAfterPackaging;
 assert.equal(beforeCost,56);
 applyDatabaseAction(data,'package-order',{row:created.row,lines:[{code,quantity:1}]});
 const after=data.state.sales.find(s=>s.row===created.row);
 assert.equal(after.packagingCost,14);
 assert.equal(after.profitAfterPackaging,beforeProfit+42);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===code).reserved,1);
 assert.equal(data.state.purchases.length,beforePurchases);
 applyDatabaseAction(data,'package-order',{row:created.row,lines:[{code,quantity:4}]});
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===code).reserved,4);
 assert.equal(after.packagingCost,56);
 applyDatabaseAction(data,'package-order',{row:created.row,lines:[]});
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===code).available,50);
 assert.equal(after.packagingCost,0);
 assert.equal(after.gross,6000);
});
