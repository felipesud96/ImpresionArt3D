import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState,currentQuote} from '../server/postgres-state.js';
import {fixedSupplyChoices} from '../public/fixed-material-ui.js';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function ready(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 return data;
}
const product=(code,extras={})=>({
 code,name:code,price:2500,hours:1,colors:[{color:'Blanco',grams:8}],...extras
});

test('El editor no muestra ni envía un contador de imanes sin inventario',()=>{
 assert.doesNotMatch(app,/numberField\('Imanes \(unidades\)','magnets'/);
 assert.doesNotMatch(app,/find\('magnets'\)/);
 assert.doesNotMatch(app,/magnets:num\('magnets'\)/);
 assert.match(app,/fixedSupplies:readFixedSupplies\(f\)/);
 assert.match(app,/createFixedMaterial/);
});

test('No hay imanes implícitos: productos nuevos sin material no consumen stock',()=>{
 const data=ready();
 applyDatabaseAction(data,'create-product',product('SIN-IMAN',{magnets:4}));
 const state=projectDatabaseState(data);
 const p=state.products.find(x=>x.code==='SIN-IMAN');
 assert.equal(p.magnets,0);
 assert.deepEqual(p.fixedSupplies,[]);
 assert.equal(state.packaging.items.length,0);
 const q=currentQuote(data,{code:p.code,quantity:2,price:2500,colors:['Blanco'],boleta:'No'});
 assert.deepEqual(q.packaging,[]);
 assert.equal(q.packagingCost,0);
});

test('Si el producto utiliza imanes, los reserva únicamente desde Insumos fijos',()=>{
 const data=ready();
 const material=applyDatabaseAction(data,'package-item',{
  name:'Imanes redondos',kind:'insumo',initial:12,initialUnitCost:80,minimum:0
 });
 const magnet=projectDatabaseState(data).packaging.items.find(x=>x.code===material.code);
 assert.equal(magnet.available,12);
 assert.equal(fixedSupplyChoices(projectDatabaseState(data).packaging.items).length,1);
 applyDatabaseAction(data,'create-product',product('CON-IMAN',{
  fixedSupplies:[{code:material.code,quantityPerUnit:2}]
 }));
 const p=projectDatabaseState(data).products.find(x=>x.code==='CON-IMAN');
 assert.equal(p.packagingUnitCost,160);
 assert.equal(p.magnets,0);
 const quote=currentQuote(data,{code:'CON-IMAN',quantity:3,price:2500,colors:['Blanco'],boleta:'No'});
 assert.equal(quote.packagingCost,480);
 assert.equal(quote.packaging[0].quantity,6);
 const order=applyDatabaseAction(data,'create-order',{
  code:'CON-IMAN',client:'Cliente',quantity:3,price:2500,colors:['Blanco'],
  boleta:'No',payment:'Pendiente',status:'Por hacer',date:'2026-11-17'
 });
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===material.code).available,6);
 assert.equal(data.lockedCosts[order.row].cost,
  data.state.sales.find(x=>x.row===order.row).cost+480);
});

test('Sin imanes registrados no se pueden seleccionar artificialmente; se conservan datos antiguos',()=>{
 const data=ready();
 assert.throws(()=>applyDatabaseAction(data,'create-product',product('INVENTADO',{
  fixedSupplies:[{code:'PKG-999',quantityPerUnit:2}]
 })),/no existe o no está activo/);
 const created=applyDatabaseAction(data,'create-product',product('LEGADO'));
 const original=data.state.products.find(x=>x.row===created.row);
 original.magnets=3; // Dato anterior a la receta de insumos, no inventario.
 applyDatabaseAction(data,'patch-product',{row:created.row,name:'Legado editado'});
 const saved=projectDatabaseState(data).products.find(x=>x.row===created.row);
 assert.equal(saved.magnets,3);
 assert.equal(saved.fixedSupplies.length,0);
 assert.equal(projectDatabaseState(data).packaging.items.length,0);
});
