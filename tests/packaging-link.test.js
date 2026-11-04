import test from 'node:test';
import assert from 'node:assert/strict';
import {createImportedState,projectDatabaseState,applyDatabaseAction} from '../server/postgres-state.js';
import {makeDemoStore} from '../server/demo.js';
const setup=()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 data.state.purchases.unshift({row:25,category:'Insumos',description:'Bolsa de Empaque',
  rolls:1,total:6986,received:true,date:'02/11/2026',supplier:'Proveedor',quotas:3,paidQuotas:0});
 return data;
};
test('Vincular compra original crea stock por unidades reales, sin segunda compra ni gasto',()=>{
 const data=setup(),before=data.state.purchases.length;
 const result=applyDatabaseAction(data,'link-package-purchase',{purchaseRow:25,code:'__new__',name:'Bolsas transparentes',units:100});
 assert.equal(result.total,6986);assert.equal(result.units,100);assert.equal(data.state.purchases.length,before);
 assert.equal(data.state.purchases[0].total,6986);
 assert.equal(data.state.packaging.items.length,1);
 assert.equal(data.state.packaging.purchases.length,1);
 const projected=projectDatabaseState(data);
 assert.equal(projected.packaging.items[0].available,100);
 assert.equal(projected.packaging.items[0].unitCost,69.86);
 assert.equal(data.state.purchases[0].packagingLink.units,100);
 assert.equal(data.state.packaging.purchases[0].sourcePurchaseRow,25);
});
test('Impide duplicar la misma compra y conserva íntegramente el stock',()=>{
 const data=setup();
 applyDatabaseAction(data,'link-package-purchase',{purchaseRow:25,code:'__new__',name:'Bolsa',units:100});
 assert.throws(()=>applyDatabaseAction(data,'link-package-purchase',{purchaseRow:25,code:'__new__',name:'Otra bolsa',units:100}),/ya está vinculada/);
 assert.equal(projectDatabaseState(data).packaging.items[0].available,100);
});
test('Vincular a un tipo ya existente suma cantidades y promedio de costo',()=>{
 const data=setup();
 const existing=applyDatabaseAction(data,'package-item',{name:'Bolsa',initial:10,initialUnitCost:40,minimum:0});
 const r=applyDatabaseAction(data,'link-package-purchase',{purchaseRow:25,code:existing.code,units:100});
 assert.equal(r.code,existing.code);
 const p=projectDatabaseState(data).packaging.items[0];
 assert.equal(p.available,110);
 assert.equal(p.unitCost,67.15);
});
test('Recepción en Compras controla stock de empaque asociado',()=>{
 const data=setup();
 data.state.purchases[0].received=false;
 applyDatabaseAction(data,'link-package-purchase',{purchaseRow:25,code:'__new__',name:'Bolsa',units:100});
 assert.equal(projectDatabaseState(data).packaging.items[0].available,0);
 applyDatabaseAction(data,'patch-purchase',{row:25,received:true});
 assert.equal(projectDatabaseState(data).packaging.items[0].available,100);
 applyDatabaseAction(data,'patch-purchase',{row:25,received:false});
 assert.equal(projectDatabaseState(data).packaging.items[0].available,0);
});
test('No confunde una compra de un paquete con una unidad individual',()=>{
 const data=setup();
 for(const value of [0,-1,1.5,'',1_000_001,Number.NaN])
  assert.throws(()=>applyDatabaseAction(data,'link-package-purchase',{purchaseRow:25,code:'__new__',name:'Bolsa',units:value}),/cuántas bolsas/);
 assert.equal(data.state.packaging.items.length,0);
});
test('Solo Insumos se pueden vincular; la compra y sus cuotas siguen intactas',()=>{
 const data=setup();
 data.state.purchases[0].category='Equipo';
 assert.throws(()=>applyDatabaseAction(data,'link-package-purchase',{purchaseRow:25,code:'__new__',name:'Bolsa',units:100}),/Solo se pueden vincular/);
 assert.equal(data.state.purchases[0].quotas,3);
 assert.equal(data.state.packaging.purchases.length,0);
});
