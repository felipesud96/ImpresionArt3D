import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {packagingChoices,fixedSupplyChoices,fixedSupplySeed} from '../public/fixed-material-ui.js';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/warm-theme.css',import.meta.url),'utf8');

test('El selector de empaque acepta material histórico sin kind y excluye insumos',()=>{
 const items=[
  {code:'P1',name:'Papel fotográfico',kind:'insumo',active:true,unitCost:60},
  {code:'B1',name:'Bolsa celofán 10x15',active:true,unitCost:20},
  {code:'B2',name:'Caja regalo',kind:'empaque',active:true,unitCost:80},
  {code:'B3',name:'Bolsa descontinuada',kind:'empaque',active:false,unitCost:80}
 ];
 assert.deepEqual(packagingChoices(items).map(x=>x.code),['B1','B2']);
 assert.deepEqual(fixedSupplyChoices(items).map(x=>x.code),['P1']);
 assert.deepEqual(fixedSupplySeed({defaultPackaging:{code:'P1',quantityPerUnit:2}},items),
  [{code:'P1',quantityPerUnit:2}]);
});

test('El backend recupera el empaque previo sin clasificación ni costo duplicado',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={
  enabled:true,items:[{code:'PKG-007',name:'Bolsa celofán 10x15',initial:500,initialUnitCost:30,minimum:0,active:true}],
  purchases:[],assignments:[]
 };
 const state=projectDatabaseState(data);
 assert.equal(state.packaging.items[0].kind,'empaque');
 assert.equal(state.packaging.items[0].available,500);
 assert.equal(state.packaging.items[0].unitCost,30);
 assert.equal(state.packaging.totalAvailable,500);
});

test('Alta impide duplicar bolsa del mismo tipo y no reutiliza códigos',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={items:[{code:'PKG-007',name:'Bolsa celofán',kind:'empaque',initial:5,initialUnitCost:20,active:true}],purchases:[],assignments:[]};
 assert.throws(
  ()=>applyDatabaseAction(data,'package-item',{kind:'empaque',name:'  BOLSA CELÓFAN  ',initial:5,initialUnitCost:20}),
  /Ya existe un empaque/
 );
 assert.equal(data.state.packaging.items.length,1);
 const added=applyDatabaseAction(data,'package-item',{kind:'insumo',name:'Mica laminada',initial:10,initialUnitCost:10});
 assert.equal(added.code,'PKG-008');
});

test('El formulario crea materiales sin perder el producto y es responsive',()=>{
 assert.match(app,/function bindProductMaterialCreator/);
 assert.match(app,/state\.packaging=updated\.packaging/);
 assert.match(app,/updateFixedChoices\(state\.packaging\?\.items\|\|\[\]\)/);
 assert.match(app,/form\.querySelector\('#addFixedMaterial'\)/);
 assert.match(app,/new Option\('Sin empaque'/);
 assert.match(css,/\.product-editor-modal \.product-create-material\[hidden\]\{display:none!important\}/);
 assert.match(css,/@media\(max-width:720px\)/);
});
