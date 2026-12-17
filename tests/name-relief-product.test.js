import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';

const sq=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
const nameRelief=(extra={})=>({enabled:true,params:{anclaAx:-24.87,anclaBx:37.96},silhouette:[[sq(-30,-5,41,5)]],
  template:{name:'Esfera_Reno.3mf',path:'models/x.3mf',thicknessMm:4},...extra});
const base=()=>({code:'ESFERA-NOMBRE',name:'Esfera con nombre',price:4500,hours:1,colors:[{color:'Blanco',grams:11}]});
const setup=()=>{
  const data=createImportedState(makeDemoStore().snapshot());
  data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
  return data;
};
const product=(data,row)=>data.state.products.find(p=>p.row===row);

test('Producto personalizable guarda parámetros y agrega el campo Nombre',()=>{
  const data=setup();
  const {row}=applyDatabaseAction(data,'create-product',{...base(),nameRelief:nameRelief()});
  const p=product(data,row);
  assert.equal(p.nameRelief.enabled,true);
  assert.equal(p.nameRelief.params.relieveMm,1);
  assert.equal(p.nameRelief.params.baseMm,4);
  assert.equal(p.personalizationFields[0].label,'Nombre');
  assert.equal(p.personalizationFields[0].required,true);
});
test('Sin nameRelief el producto no es personalizable',()=>{
  const data=setup();
  const {row}=applyDatabaseAction(data,'create-product',base());
  assert.equal(product(data,row).nameRelief,null);
});
test('Rechaza parámetros fuera de rango o silueta ausente',()=>{
  const data=setup();
  assert.throws(()=>applyDatabaseAction(data,'create-product',{...base(),nameRelief:nameRelief({params:{baseMm:-3}})}),/baseMm/);
  assert.throws(()=>applyDatabaseAction(data,'create-product',{...base(),nameRelief:nameRelief({silhouette:[]})}),/3MF/);
  assert.throws(()=>applyDatabaseAction(data,'create-product',{...base(),nameRelief:nameRelief({silhouette:[[[[0,0],[1,NaN],[2,2],[0,0]]]]})}),/silueta/);
});
test('Editar mantiene la configuración y se puede desactivar',()=>{
  const data=setup();
  const {row}=applyDatabaseAction(data,'create-product',{...base(),nameRelief:nameRelief()});
  applyDatabaseAction(data,'patch-product',{row,price:5000});
  assert.equal(product(data,row).nameRelief.enabled,true);
  applyDatabaseAction(data,'patch-product',{row,nameRelief:null,personalizationFields:[]});
  assert.equal(product(data,row).nameRelief,null);
  const p=projectDatabaseState(data).state?.products||projectDatabaseState(data).products;
  assert.ok(p);
});
test('El campo Nombre no se duplica y respeta el máximo de cuatro',()=>{
  const data=setup();
  const f=n=>({label:'Campo '+n,type:'text'});
  assert.throws(()=>applyDatabaseAction(data,'create-product',{...base(),personalizationFields:[f(1),f(2),f(3),f(4)],nameRelief:nameRelief()}),/Quita un campo/);
  const {row}=applyDatabaseAction(data,'create-product',{...base(),personalizationFields:[{label:'nombre',type:'text'}],nameRelief:nameRelief()});
  assert.equal(product(data,row).personalizationFields.length,1);
});
