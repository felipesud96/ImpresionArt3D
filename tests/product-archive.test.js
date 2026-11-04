import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,projectDatabaseState,applyDatabaseAction} from '../server/postgres-state.js';
import {browseCatalog,productDetail} from '../public/catalog.js';

const fixture=()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[],purchases:[],assignments:[]};
 data.state.products.push({
  ...structuredClone(data.state.products[0]),row:25,code:'DEMO-001-V01',
  baseCode:'DEMO-001',isVariant:true,active:false,variantLabel:'Variante de prueba',variantMode:'FIJA'
 });
 return data;
};

test('Eliminar oculta producto base y variantes sin borrar pedidos, inventario ni histórico',()=>{
 const data=fixture();
 const original=JSON.stringify(data.state.sales);
 const originalInventory=JSON.stringify(projectDatabaseState(data).inventory);
 const result=applyDatabaseAction(data,'archive-product',{row:6});
 assert.equal(result.code,'DEMO-001');
 assert.equal(result.archivedVariants,1);
 assert.equal(result.previousOrders,1);
 const base=data.state.products.find(p=>p.code==='DEMO-001');
 const variant=data.state.products.find(p=>p.code==='DEMO-001-V01');
 assert.equal(base.active,false);
 assert.ok(base.archivedAt);
 assert.equal(variant.active,false);
 assert.ok(variant.archivedAt);
 assert.equal(JSON.stringify(data.state.sales),original);
 assert.equal(JSON.stringify(projectDatabaseState(data).inventory),originalInventory);
 assert.equal(browseCatalog(projectDatabaseState(data)).items.some(p=>p.code==='DEMO-001'),false);
});

test('Restaurar recupera producto y mantiene variantes originalmente inactivas',()=>{
 const data=fixture();
 applyDatabaseAction(data,'archive-product',{row:6});
 const result=applyDatabaseAction(data,'restore-product',{row:6});
 assert.equal(result.restored,true);
 const base=data.state.products.find(p=>p.code==='DEMO-001');
 const variant=data.state.products.find(p=>p.code==='DEMO-001-V01');
 assert.equal(base.active,true);
 assert.equal(base.archivedAt,undefined);
 assert.equal(variant.active,false);
 assert.equal(variant.archivedAt,undefined);
 assert.ok(browseCatalog(projectDatabaseState(data)).items.some(p=>p.code==='DEMO-001'));
});

test('No se puede eliminar dos veces ni restaurar un producto que no está eliminado',()=>{
 const data=fixture();
 assert.throws(()=>applyDatabaseAction(data,'restore-product',{row:6}),/no está eliminado/);
 applyDatabaseAction(data,'archive-product',{row:6});
 assert.throws(()=>applyDatabaseAction(data,'archive-product',{row:6}),/ya fue eliminado/);
 assert.throws(()=>applyDatabaseAction(data,'archive-product',{row:123456}),/No encontramos el producto/);
});

test('No permite cotizar ni crear pedidos nuevos con un producto eliminado',()=>{
 const data=fixture();
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
 applyDatabaseAction(data,'archive-product',{row:6});
 assert.throws(()=>applyDatabaseAction(data,'create-order',{
  code:'DEMO-001',quantity:1,client:'Cliente',date:'2026-11-04',price:4500,colors:['Blanco','Dorado'],boleta:'No',status:'Por hacer'
 }),/Selecciona un producto válido/);
});

test('La ficha del eliminado muestra restaurar y oculta acciones de venta/edición',()=>{
 const data=fixture();applyDatabaseAction(data,'archive-product',{row:6});
 const state=projectDatabaseState(data);
 const html=productDetail(state,'DEMO-001',{
  esc:s=>String(s),clp:x=>'$'+x,amount:x=>String(x),icon:()=>'',favorites:[]
 });
 assert.match(html,/Restaurar producto/);
 assert.doesNotMatch(html,/data-detail-action="quick-product-order"/);
 assert.doesNotMatch(html,/data-detail-action="edit-product"/);
 assert.doesNotMatch(html,/data-detail-action="new-variant"/);
});

test('No afecta la disponibilidad de otros productos ni sus variantes',()=>{
 const data=fixture();applyDatabaseAction(data,'archive-product',{row:6});
 const visible=browseCatalog(projectDatabaseState(data)).items.map(p=>p.code);
 assert.ok(visible.includes('DEMO-002'));
 assert.ok(!visible.includes('DEMO-001'));
});
