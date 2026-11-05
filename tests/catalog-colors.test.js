import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState,currentQuote} from '../server/postgres-state.js';
import {allowedColorsFor,selectableColorsFor,validateColorsFor} from '../public/color-options.js';
import {serializeMultiOrderForm} from '../public/order-lines.js';

function setup(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 data.state.extras={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
 const {row}=applyDatabaseAction(data,'create-product',{
  code:'ESFERA-CAMPANA',name:'Esfera Campana',price:1500,hours:0.45,
  colors:[{color:'Blanco',grams:11}],allowedColors:['Rojo','Amarillo','Blanco']
 });
 return {data,row};
}
const order=items=>({
 items,client:'Prueba de colores',date:'2026-11-05',boleta:'No',
 status:'Por hacer',payment:'Pendiente',rushFee:0
});
const item=(color,quantity)=>({
 code:'ESFERA-CAMPANA',quantity,price:1500,colors:[color]
});
test('Catálogo almacena la paleta Rojo Amarillo Blanco sin confundir gramos por unidad',()=>{
 const {data,row}=setup(),p=data.state.products.find(p=>p.row===row);
 assert.deepEqual(p.allowedColors,['Rojo','Amarillo','Blanco']);
 assert.deepEqual(p.colors,[{color:'Blanco',grams:11}]);
 assert.deepEqual(allowedColorsFor(p,data.state.products),p.allowedColors);
 assert.deepEqual(selectableColorsFor(p,data.state.products,data.state.inventory),['Amarillo','Blanco','Rojo']);
 assert.throws(()=>validateColorsFor(p,data.state.products,['Azul']),/solo permite/);
});

test('Un pedido con tres esferas del mismo color reserva 33 gramos del color elegido',()=>{
 const {data}=setup(),before=data.state.sales.length;
 const {row}=applyDatabaseAction(data,'create-order',order([item('Rojo',3)]));
 const sale=data.state.sales.find(o=>o.row===row),view=projectDatabaseState(data);
 assert.equal(data.state.sales.length,before+1);
 assert.equal(sale.gross,4500);
 assert.equal(sale.items.length,1);
 assert.deepEqual(sale.colors,[{color:'Rojo',grams:33}]);
 assert.equal(sale.totalGrams,33);
 assert.ok(view.inventory.find(x=>x.color==='Rojo').reserved>=33);
});

test('Un mismo pedido divide una esfera roja amarilla y blanca, con stock individual',()=>{
 const {data}=setup(),salesCount=data.state.sales.length;
 const before=Object.fromEntries(projectDatabaseState(data).inventory.map(i=>[i.color,i.reserved]));
 const {row}=applyDatabaseAction(data,'create-order',order([
  item('Rojo',1),item('Amarillo',1),item('Blanco',1)
 ]));
 const sale=data.state.sales.find(x=>x.row===row),after=projectDatabaseState(data);
 assert.equal(data.state.sales.length,salesCount+1);
 assert.equal(sale.items.length,3);
 assert.equal(sale.product,'Esfera Campana · 3 colores');
 assert.equal(sale.quantity,3);
 assert.equal(sale.gross,4500);
 assert.equal(sale.totalGrams,33);
 for(const color of ['Rojo','Amarillo','Blanco']){
  assert.deepEqual(sale.colors.find(c=>c.color===color),{color,grams:11});
  assert.equal(after.inventory.find(i=>i.color===color).reserved-before[color],11);
 }
});

test('La paleta también se aplica al cotizador y rechaza colores no autorizados',()=>{
 const {data}=setup();
 assert.throws(()=>applyDatabaseAction(data,'create-order',order([item('Azul',1)])),/solo permite/);
 assert.throws(()=>currentQuote(data,{code:'ESFERA-CAMPANA',quantity:1,price:1500,colors:['Azul'],boleta:'No'}),/solo permite/);
});

test('Actualizar paleta no cambia receta y conserva precios históricos',()=>{
 const {data,row}=setup(),p=data.state.products.find(x=>x.row===row);
 const first=applyDatabaseAction(data,'create-order',order([item('Rojo',1)]));
 const sale=data.state.sales.find(x=>x.row===first.row),gross=sale.gross;
 applyDatabaseAction(data,'patch-product',{
  row,code:p.code,name:p.name,dimensions:p.dimensions,price:1500,hours:p.hours,
  colors:p.colors,allowedColors:['Blanco','Amarillo'],imageUrl:p.imageUrl||'',imagePublicId:p.imagePublicId||''
 });
 assert.deepEqual(p.allowedColors,['Blanco','Amarillo']);
 assert.deepEqual(p.colors,[{color:'Blanco',grams:11}]);
 assert.equal(sale.gross,gross);
 assert.throws(()=>applyDatabaseAction(data,'create-order',order([item('Rojo',1)])),/solo permite/);
});

function row(code,qty,price,mode,splits=[],uniformColor='Blanco'){
 const el=(value)=>({value:String(value)});
 const pieces=splits.map(([color,quantity])=>({
  querySelector:q=>q.includes('split-color')?el(color):q.includes('split-qty')?el(quantity):null
 }));
 return {
  querySelector:q=>q.includes('color-mode')?el(mode):q.includes('quantity')?el(qty):
    q.includes('price')?el(price):q.includes('code')?el(code):null,
  querySelectorAll:q=>q==='.multi-color-entry'?pieces:q==='[data-color-index]'?[el(uniformColor)]:[]
 };
}
function form(rows){
 return {
  querySelectorAll:q=>q==='.multi-order-line'?rows:[],
  elements:{
   rushFee:{value:'0'},client:{value:'Cliente colores'},date:{value:'2026-11-05'},
   phone:{value:''},delivery:{value:''},boleta:{value:'No'},status:{value:'Por hacer'},
   urgencyNote:{value:''},detail:{value:''}
  }
 };
}
test('Formulario desglosa una cantidad de 3 en tres colores dentro del mismo pedido',()=>{
 const result=serializeMultiOrderForm(form([row('ESFERA-CAMPANA',3,1500,'mixed',[
  ['Rojo',1],['Amarillo',1],['Blanco',1]
 ])]));
 assert.deepEqual(result.items,[item('Rojo',1),item('Amarillo',1),item('Blanco',1)]);
});
test('Formulario mantiene tres unidades del mismo color cuando elige Todas iguales',()=>{
 const result=serializeMultiOrderForm(form([row('ESFERA-CAMPANA',3,1500,'same')]));
 assert.deepEqual(result.items,[item('Blanco',3)]);
});
test('Formulario exige que la distribución sume la cantidad y no repita colores',()=>{
 assert.throws(()=>serializeMultiOrderForm(form([row('ESFERA-CAMPANA',3,1500,'mixed',[
  ['Rojo',1],['Amarillo',1]
 ])])),/sumar exactamente 3/);
 assert.throws(()=>serializeMultiOrderForm(form([row('ESFERA-CAMPANA',3,1500,'mixed',[
  ['Rojo',2],['Rojo',1]
 ])])),/No repitas un color/);
});


test('La Esfera Campana real solo ofrece Blanco, Amarillo Brillante y Rojo, aunque existan seis filamentos',()=>{
 const product={code:'ESFERA-CAMPANA',name:'Esfera Campana',active:true,isVariant:false,
  variantMode:'LIBRE',allowedColors:['Blanco','Amarillo Brillante','Rojo'],
  colors:[{color:'Blanco',grams:10}]};
 const state={products:[product],
  inventory:['Negro','Amarillo','Azul','Blanco','Amarillo Brillante','Rojo'].map(color=>({color}))};
 assert.deepEqual(selectableColorsFor(product,state.products,state.inventory),
  ['Blanco','Amarillo Brillante','Rojo']);
 const approved=serializeMultiOrderForm(form([row('ESFERA-CAMPANA',4,1500,'mixed',[
  ['Blanco',2],['Rojo',1],['Amarillo Brillante',1]
 ])]),state);
 assert.deepEqual(approved.items,[item('Blanco',2),item('Rojo',1),item('Amarillo Brillante',1)]);
 for(const forbidden of ['Negro','Amarillo','Azul']){
  assert.throws(()=>serializeMultiOrderForm(form([row('ESFERA-CAMPANA',1,1500,'mixed',[
   [forbidden,1]
  ])]),state),/Revisa el color/);
  assert.throws(()=>serializeMultiOrderForm(form([row('ESFERA-CAMPANA',1,1500,'same',[],forbidden)]),state),/Revisa los colores/);
 }
});

test('La paleta del producto guardado es la autoridad aun si el formulario quedó abierto en otro equipo',()=>{
 const product={code:'ESFERA-CAMPANA',active:true,isVariant:false,variantMode:'LIBRE',
  allowedColors:['Blanco','Rojo'],colors:[{color:'Blanco',grams:10}]};
 const state={products:[product],inventory:['Blanco','Rojo','Azul'].map(color=>({color}))};
 assert.throws(()=>serializeMultiOrderForm(form([row('ESFERA-CAMPANA',1,1500,'mixed',[
  ['Azul',1]
 ])]),state),/Revisa el color/);
 product.allowedColors=['Blanco','Rojo','Azul'];
 const nowAllowed=serializeMultiOrderForm(form([row('ESFERA-CAMPANA',1,1500,'mixed',[
  ['Azul',1]
 ])]),state);
 assert.deepEqual(nowAllowed.items,[item('Azul',1)]);
});
