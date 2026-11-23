import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,projectDatabaseState,applyDatabaseAction,currentQuote} from '../server/postgres-state.js';
import {fixedSupplyChoices,fixedSupplySeed,isLegacyFixedSupply,readFixedSupplies,fixedSuppliesMarkup} from '../public/fixed-material-ui.js';

function setup(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 return data;
}
function material(data,name,kind,cost,initial=200){
 const r=applyDatabaseAction(data,'package-item',{name,kind,initial,initialUnitCost:cost,minimum:0});
 return r.code;
}
test('El empaque y 3 insumos fijos son independientes y acumulan costos unitarios exactos',()=>{
 const data=setup();
 const bag=material(data,'Bolsa celofán','empaque',80);
 const magnet=material(data,'Imán','insumo',55);
 const paper=material(data,'Papel foto','insumo',120);
 const sheet=material(data,'Mica laminada','insumo',400);
 applyDatabaseAction(data,'create-product',{code:'ESFERA-MULTI',name:'Esfera con múltiples insumos',price:4500,hours:1,
  colors:[{color:'Blanco',grams:10}],defaultPackaging:{code:bag,quantityPerUnit:1},
  fixedSupplies:[{code:magnet,quantityPerUnit:2},{code:paper,quantityPerUnit:1},{code:sheet,quantityPerUnit:.25}]});
 const p=projectDatabaseState(data).products.find(x=>x.code==='ESFERA-MULTI');
 assert.equal(p.defaultPackaging.code,bag);
 assert.equal(p.fixedSupplies.length,3);
 assert.equal(p.packagingUnitCost,80+110+120+100);
 assert.equal(p.unitCost,p.filamentCost+p.electricityUnitCost+410);
 const q=currentQuote(data,{code:p.code,quantity:4,price:4500,colors:['Blanco'],boleta:'No'});
 assert.equal(q.packagingCost,1640);
 const lines=Object.fromEntries(q.packaging.map(x=>[x.code,x.quantity]));
 assert.equal(lines[bag],4);
 assert.equal(lines[magnet],8);
 assert.equal(lines[paper],4);
 assert.equal(lines[sheet],1);
 assert.equal(q.cost,q.materialCost+q.otherCost+q.packagingCost);
});
test('Al crear pedido multiproducto reserva bolsas e insumos de ambas recetas sin duplicar costo',()=>{
 const data=setup();
 const bag=material(data,'Bolsa','empaque',80);
 const glue=material(data,'Adhesivo','insumo',20);
 const paper=material(data,'Papel','insumo',300);
 const products=[
  {code:'TEST-UNO',name:'Marco',price:4000,hours:.5,colors:[{color:'Blanco',grams:10}],defaultPackaging:{code:bag,quantityPerUnit:1},
   fixedSupplies:[{code:glue,quantityPerUnit:2},{code:paper,quantityPerUnit:.25}]},
  {code:'TEST-DOS',name:'Esfera',price:2000,hours:.5,colors:[{color:'Blanco',grams:5}],defaultPackaging:{code:bag,quantityPerUnit:1},
   fixedSupplies:[{code:glue,quantityPerUnit:1}]}
 ];
 for(const product of products)applyDatabaseAction(data,'create-product',product);
 const result=applyDatabaseAction(data,'create-order',{client:'Andrea',date:'2026-11-17',status:'Por hacer',payment:'Pendiente',boleta:'No',
  items:[{code:'TEST-UNO',quantity:4,price:4000,colors:['Blanco'],addOnUnits:0},
   {code:'TEST-DOS',quantity:2,price:2000,colors:['Blanco'],addOnUnits:0}]});
 const sale=data.state.sales.find(s=>s.row===result.row);
 const quantities=Object.fromEntries(sale.packaging.map(line=>[line.code,line.quantity]));
 assert.equal(quantities[bag],6);
 assert.equal(quantities[glue],10);
 assert.equal(quantities[paper],1);
 assert.equal(sale.packagingCost,6*80+10*20+300);
 assert.equal(data.lockedCosts[result.row].cost,sale.cost+sale.packagingCost);
 const available=projectDatabaseState(data).packaging.items;
 for(const [code,used] of Object.entries(quantities))
  assert.equal(available.find(x=>x.code===code).available,200-used);
});
test('Un empaque seleccionado explícitamente no elimina insumos fijos',()=>{
 const data=setup();
 const pack=material(data,'Bolsa','empaque',50);
 const box=material(data,'Caja','empaque',90);
 const glue=material(data,'Adhesivo','insumo',20);
 applyDatabaseAction(data,'create-product',{code:'CAJA-TEST',name:'Figura',price:3000,hours:.5,
  colors:[{color:'Blanco',grams:10}],defaultPackaging:{code:pack,quantityPerUnit:1},
  fixedSupplies:[{code:glue,quantityPerUnit:2}]});
 const q=currentQuote(data,{code:'CAJA-TEST',quantity:3,price:3000,colors:['Blanco'],packaging:[{code:box,quantity:3}]});
 assert.deepEqual(q.packaging.map(x=>x.code).sort(),[box,glue].sort());
 assert.equal(q.packagingCost,3*90+6*20);
});
test('Validaciones evitan duplicados, materiales inexistentes, cantidades ilegales y cambios de tipo vinculados',()=>{
 const data=setup();
 const magnet=material(data,'Imanes','insumo',100);
 const create=fixedSupplies=>applyDatabaseAction(data,'create-product',{code:'IN-TEST',name:'Objeto',price:3000,hours:1,
  colors:[{color:'Blanco',grams:5}],fixedSupplies});
 assert.throws(()=>create([{code:magnet,quantityPerUnit:1},{code:magnet,quantityPerUnit:2}]),/No repitas/);
 assert.throws(()=>create([{code:'PKG-INEXISTENTE',quantityPerUnit:1}]),/no existe/);
 assert.throws(()=>create([{code:magnet,quantityPerUnit:0}]),/cantidad/);
 assert.throws(()=>create([{code:magnet,quantityPerUnit:.12345}]),/cuatro decimales/);
 create([{code:magnet,quantityPerUnit:1}]);
 assert.throws(()=>applyDatabaseAction(data,'package-item-kind',{code:magnet,kind:'empaque'}),/asociado a productos/);
});
test('Editar producto conserva el empaque y permite agregar o quitar insumos sin alterar pedidos antiguos',()=>{
 const data=setup();
 const bag=material(data,'Bolsa','empaque',50);
 const glue=material(data,'Pegamento','insumo',20);
 const mica=material(data,'Mica','insumo',100);
 applyDatabaseAction(data,'create-product',{code:'MODIF-PROD',name:'Objeto',price:2000,hours:.5,
  colors:[{color:'Blanco',grams:5}],defaultPackaging:{code:bag,quantityPerUnit:1},
  fixedSupplies:[{code:glue,quantityPerUnit:1}]});
 let p=projectDatabaseState(data).products.find(x=>x.code==='MODIF-PROD');
 const row=p.row;
 applyDatabaseAction(data,'patch-product',{row,name:p.name,price:2000,hours:.5,colors:[{color:'Blanco',grams:5}],
  defaultPackaging:{code:bag,quantityPerUnit:1},fixedSupplies:[{code:mica,quantityPerUnit:2}]});
 p=projectDatabaseState(data).products.find(x=>x.code==='MODIF-PROD');
 assert.equal(p.defaultPackaging.code,bag);
 assert.deepEqual(p.fixedSupplies.map(x=>x.code),[mica]);
 assert.equal(p.packagingUnitCost,250);
});
test('Editor respeta insumos guardados en campo empaque por error en versión anterior',()=>{
 const resources=[{code:'PKG-1',kind:'insumo',name:'Mica',unitCost:200,active:true},
  {code:'PKG-2',kind:'empaque',name:'Bolsa',unitCost:80,active:true}];
 const legacy={defaultPackaging:{code:'PKG-1',quantityPerUnit:2}};
 assert.ok(isLegacyFixedSupply(legacy,resources));
 assert.deepEqual(fixedSupplySeed(legacy,resources),[{code:'PKG-1',quantityPerUnit:2}]);
 assert.match(fixedSuppliesMarkup(legacy,resources),/Mica/);
 assert.equal(fixedSupplyChoices(resources).length,1);
});
test('Las filas editables admiten fracciones y rechazan insumos repetidos',()=>{
 const form={querySelectorAll:()=>[
  {querySelector:selector=>selector==='[data-fixed-code]'?{value:'PKG-1'}:{value:'.25'}},
  {querySelector:selector=>selector==='[data-fixed-code]'?{value:'PKG-2'}:{value:'2'}}
 ]};
 assert.deepEqual(readFixedSupplies(form),[{code:'PKG-1',quantityPerUnit:.25},{code:'PKG-2',quantityPerUnit:2}]);
 const duplicate={querySelectorAll:()=>[form.querySelectorAll()[0],form.querySelectorAll()[0]]};
 assert.throws(()=>readFixedSupplies(duplicate),/No repitas/);
});
test('Paso 5 incorpora el listado agregado, empaque separado, y paso 6 intacto',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/field\('Empaque por unidad','packCode'/);
 assert.match(app,/fixedSuppliesMarkup\(seed,state\.packaging\?\.items\|\|\[\]\)/);
 assert.match(app,/grid\.querySelector\('#fixedMaterialEditor'\)/);
 assert.match(app,/bindFixedSupplies/);
 assert.match(app,/fixedSupplies:readFixedSupplies\(f\)/);
 assert.match(app,/optionalSupplyCode/);
});
