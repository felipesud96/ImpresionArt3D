import test from 'node:test';
import assert from 'node:assert/strict';
import {groupOrders,ungroupOrders} from '../server/order-groups.js';
import {orderGroupEntries,groupOverview} from '../public/order-group-ui.js';
import {groupedOrderCard,groupedOrderColors} from '../public/order-group-cards.js';
import {sizeGroupEligible,guessHeightCm,readSizeGroupWizard} from '../public/size-group-wizard.js';
import {applyDatabaseAction,createImportedState,projectDatabaseState} from '../server/postgres-state.js';
import {makeDemoStore} from '../server/demo.js';
import {compactCatalog} from '../public/catalog.js';

const makeSales=()=>[
 {row:9,code:'ESFERA',client:'Cliente A',detail:'Nombre: Sofía',gross:1500,
  quantity:1,price:1500,status:'Por hacer',payment:'Pendiente',totalGrams:11,
  profitAfterPackaging:1300,paidAmount:0,balance:1500,colors:[{color:'Blanco',grams:11}],packaging:[{code:'BOLSA',quantity:1}]},
 {row:10,code:'RENO',client:'Cliente A',detail:'Rojo con nombre Luna',gross:3000,
  quantity:2,price:1500,status:'Por hacer',payment:'Abono',totalGrams:22,
  profitAfterPackaging:2650,paidAmount:1000,balance:2000,colors:[{color:'Rojo',grams:22}],packaging:[{code:'BOLSA',quantity:2}]},
 {row:11,code:'CINTA',client:'Cliente B',detail:'Incluir tarjeta',gross:1200,
  quantity:1,price:1200,status:'Entregado',payment:'Pagado',totalGrams:10,
  profitAfterPackaging:1050,paidAmount:1200,balance:0,packaging:[]}
];
test('Agrupar dos pedidos del mismo cliente no modifica ventas, abonos, bolsas ni stock',()=>{
 const state={sales:makeSales(),inventory:[{color:'Blanco',physical:400,available:300}],orderGroups:[]};
 const before=structuredClone({sales:state.sales,inventory:state.inventory});
 const response=groupOrders(state,{rows:[9,10]});
 assert.deepEqual(response.rows,[10,9]);
 assert.equal(response.total,4500);
 assert.equal(state.orderGroups.length,1);
 assert.deepEqual({sales:state.sales,inventory:state.inventory},before);
 const grouped=orderGroupEntries(state.sales,state.orderGroups,{filter:'Por hacer'});
 assert.equal(grouped.length,1);
 assert.equal(grouped[0].type,'group');
 assert.equal(grouped[0].orders.length,2);
 assert.equal(groupOverview(grouped[0].orders).gross,4500);
 assert.equal(groupOverview(grouped[0].orders).balance,3500);
 const undone=ungroupOrders(state,{id:response.id});
 assert.equal(undone.ungrouped,true);
 assert.equal(orderGroupEntries(state.sales,state.orderGroups,{filter:'Por hacer'}).length,2);
 assert.deepEqual({sales:state.sales,inventory:state.inventory},before);
});
test('No mezcla clientes, repite pedidos ni incluye cancelados',()=>{
 const state={sales:makeSales(),orderGroups:[]};
 assert.throws(()=>groupOrders(state,{rows:[9,11]}),/mismo cliente/);
 assert.throws(()=>groupOrders(state,{rows:[9,9]}),/repetidos/);
 assert.throws(()=>groupOrders(state,{rows:[9,404]}),/no existe/);
 assert.throws(()=>groupOrders(state,{rows:[9]}),/entre 2 y 30/);
 state.sales[1].status='Cancelado';
 assert.throws(()=>groupOrders(state,{rows:[9,10]}),/cancelados/);
 state.sales[1].status='Por hacer';
 groupOrders(state,{rows:[9,10]});
 assert.throws(()=>groupOrders(state,{rows:[9,11]}),/mismo cliente/);
 assert.throws(()=>ungroupOrders(state,{id:88}),/No se encontró/);
});
test('Mostrar comentarios tal como fueron registrados sin cambiar cobros',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 const row=data.state.sales[0].row;
 const original=structuredClone(data.state.sales[0]);
 applyDatabaseAction(data,'patch-order',{row,detail:'Nombre: Sofía\nColor blanco'});
 assert.equal(data.state.sales[0].detail,'Nombre: Sofía\nColor blanco');
 for(const key of ['gross','status','payment','totalGrams','balance','paidAmount','packaging'])
  assert.deepEqual(data.state.sales[0][key],original[key]);
 assert.throws(()=>applyDatabaseAction(data,'patch-order',{row,detail:'x'.repeat(3001)}),/3.000/);
});
test('La tarjeta agrupada mantiene observaciones y todos los accesos individuales',()=>{
 const a=makeSales();
 const html=groupedOrderCard({id:1,client:'Cliente A'},a.slice(0,2),{
  esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'),
  clp:n=>'$'+n,amount:String,pill:v=>'<span>'+v+'</span>',
  orderSelect:()=>'<select></select>',icon:()=>'<svg></svg>',dot:c=>'<span class="color-dot" title="'+c+'"></span>',extraStorage:true
 });
 assert.match(html,/Nombre: Sofía/);
 assert.match(html,/Rojo con nombre Luna/);
 assert.match(html,/4500/);
 assert.match(html,/data-action="order-note"/);
 assert.match(html,/data-action="ungroup-orders"/);
 assert.match(html,/data-action="payment"/);
 assert.match(html,/data-action="assign-pack"/);
 assert.match(html,/Pedido #4/);
 assert.match(html,/color-dot/);
 assert.match(html,/Colores seleccionados/);
 assert.match(html,/Blanco/);
 assert.match(html,/Rojo/);
});

test('La agrupación muestra un círculo y nombre de color en cada pedido individual',()=>{
 const input=makeSales();
 const helper={esc:s=>String(s).replace(/</g,'&lt;'),amount:String,
  dot:color=>'<span class="color-dot" data-color="'+color+'"></span>'};
 const first=groupedOrderColors(input[0],helper);
 const second=groupedOrderColors(input[1],helper);
 assert.match(first,/data-color="Blanco"/);
 assert.doesNotMatch(first,/data-color="Rojo"/);
 assert.match(second,/data-color="Rojo"/);
 assert.doesNotMatch(second,/data-color="Blanco"/);
 assert.match(first,/Colores seleccionados/);
});

test('Varios artículos dentro de un pedido agrupado conservan los colores de cada línea',()=>{
 const order={items:[
  {product:'Esfera campana',code:'ESF',quantity:2,colors:[{color:'Blanco',grams:22}]},
  {product:'Esfera campana',code:'ESF',quantity:1,colors:[{color:'Rojo',grams:11}]},
  {product:'Cristo',code:'CHR',quantity:1,colors:[{color:'Blanco',grams:9},{color:'Amarillo',grams:2}]}
 ]};
 const html=groupedOrderColors(order,{
  esc:s=>String(s).replace(/</g,'&lt;'),amount:String,
  dot:c=>'<span class="color-dot" data-color="'+c+'"></span>'
 });
 assert.match(html,/Esfera campana · 2 un\./);
 assert.match(html,/Esfera campana · 1 un\./);
 assert.match(html,/Cristo · 1 un\./);
 assert.equal((html.match(/data-color="Blanco"/g)||[]).length,2);
 assert.equal((html.match(/data-color="Rojo"/g)||[]).length,1);
 assert.equal((html.match(/data-color="Amarillo"/g)||[]).length,1);
});
test('Cuando el pedido antiguo no tiene colores, no muestra un color inventado',()=>{
 const html=groupedOrderColors({code:'ANTIGUO',quantity:1,colors:[]},{
  esc:String,amount:String,dot:c=>'SWATCH '+c
 });
 assert.match(html,/Sin color registrado/);
 assert.doesNotMatch(html,/SWATCH/);
});
test('Búsqueda de comentarios encuentra el grupo sin ocultar los otros productos del cliente',()=>{
 const state={sales:makeSales(),orderGroups:[]};
 groupOrders(state,{rows:[9,10]});
 const results=orderGroupEntries(state.sales,state.orderGroups,{filter:'Por hacer',query:'Sofía'});
 assert.equal(results.length,1);
 assert.equal(results[0].orders.length,2);
});

function fixture(){
 const data=createImportedState(makeDemoStore().snapshot());
 for(const [size,grams,price] of [[5,6,2000],[7,14,3500],[9,25,5000]]){
  applyDatabaseAction(data,'create-product',{
   code:'EST-'+size,name:'Estrella '+size+' cm',dimensions:(size*10)+' mm alto',price,hours:size/5,
   allowedColors:['Blanco'],colors:[{color:'Blanco',grams}],
   imageUrl:'https://example.com/estrella-'+size+'.png'
  });
 }
 return data;
}
test('Agrupar tres productos en una operación conserva códigos, materiales y precios',()=>{
 const data=fixture(),before=structuredClone(data.state.products.filter(p=>p.code.startsWith('EST-')));
 const n=data.state.products.length;
 const result=applyDatabaseAction(data,'group-size-batch',{
  baseCode:'EST-5',groupName:'Estrella',baseSizeCm:5,
  sources:[{code:'EST-7',sizeCm:7},{code:'EST-9',sizeCm:9}]
 });
 assert.equal(result.count,2);
 assert.equal(data.state.products.length,n);
 const view=projectDatabaseState(data);
 const group=view.products.filter(p=>p.code.startsWith('EST-'));
 assert.equal(group.filter(p=>!p.isVariant).length,1);
 assert.equal(group.find(p=>p.code==='EST-5').name,'Estrella');
 assert.equal(group.find(p=>p.code==='EST-9').variantLabel,'9 cm');
 assert.equal(sizeGroupEligible(view,group.find(p=>p.code==='EST-5')).length>=0,true);
 for(const p of before){
  const after=group.find(a=>a.code===p.code);
  for(const key of ['row','code','price','grams','hours','colors','imageUrl'])
   assert.deepEqual(after[key],p[key]);
 }
});
test('Agrupación inválida de tamaños no deja una conversión parcial',()=>{
 const data=fixture(),before=structuredClone(data.state.products);
 assert.throws(()=>applyDatabaseAction(data,'group-size-batch',{
  baseCode:'EST-5',groupName:'Estrella',baseSizeCm:5,
  sources:[{code:'EST-7',sizeCm:7},{code:'EST-9',sizeCm:7}]
 }),/ya existe/);
 assert.deepEqual(data.state.products,before);
});
test('El Catálogo muestra un botón visible para agrupar sin entrar a la ficha',()=>{
 const state=projectDatabaseState(fixture());
 const html=compactCatalog(state,{
  pageHead:(a,b,actions)=>actions,icon:()=>'',esc:String,clp:String,search:'',category:'Todas',page:1,favorites:[]
 });
 assert.match(html,/data-action="group-size-wizard"/);
 assert.match(html,/Agrupar productos por tamaño/);
 assert.equal(guessHeightCm({dimensions:'70 mm alto'}),7);
});
