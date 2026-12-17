import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NAV,MODULES,tabForRoute,STOCK_SECTIONS,moduleForRoute,moduleTabs,moduleNavigationGroups,mainModuleNavigation} from '../public/navigation.js';
import {actionTasks,customerOrders,productProfitability,comprehensiveSearchItems,isoDay} from '../public/experience.js';
import {taskCenterMarkup,clientDetailMarkup,filamentListTable,orderListTable,purchaseListTable,profitabilityMarkup} from '../public/experience-views.js';
import {searchResults} from '../public/search.js';
import {ORDER_FLOW_STEPS} from '../public/order-stepper.js';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';

const testState=()=>createImportedState(makeDemoStore().snapshot());
const helpers={esc:x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
 clp:x=>'$'+Math.round(Number(x)||0).toLocaleString('es-CL'),amount:x=>String(Number(x)||0),
 icon:x=>'['+x+']',pill:x=>'<b>'+x+'</b>'};
test('Los 6 módulos conservan todas las rutas originales y cada una aparece una sola vez',()=>{
 assert.equal(MODULES.length,6);
 assert.deepEqual(MODULES.map(x=>x.label),['Inicio','Ventas','Producción','Productos y stock','Finanzas','Configuración']);
 const all=MODULES.flatMap(x=>x.routes);
 assert.deepEqual([...all].sort(),NAV.map(n=>n[0]).sort());
 assert.equal(new Set(all).size,NAV.length);
 assert.deepEqual(moduleTabs('catalogo').map(x=>x[0]),['catalogo','calculadora','inventario']);
 assert.equal(tabForRoute('compras'),'inventario');assert.equal(tabForRoute('catalogo'),'catalogo');
 assert.deepEqual(STOCK_SECTIONS.map(x=>x[0]),['inventario','filamentos','empaques','compras']);
 assert.equal(moduleForRoute('filamentos').id,'productos');
 assert.equal(moduleForRoute('catalogo').id,'productos');
 assert.equal(moduleForRoute('calculadora').id,'productos');
 assert.equal(moduleForRoute('clientes').id,'ventas');
 assert.deepEqual(moduleTabs('finanzas').map(x=>x[0]),['finanzas','caja','estadisticas','ahorro']);
 const {primary,more}=moduleNavigationGroups();
 assert.equal(primary.length,6);assert.equal(more.length,0);
 assert.equal(mainModuleNavigation().length,6);
});
test('Tareas accionables priorizan entregas, reservas de stock y cuentas por cobrar',()=>{
 const state={sales:[{row:9,client:'Emma',product:'Esfera',status:'Por hacer',delivery:'2026-11-05',balance:3000}],
  inventory:[{color:'Blanco',available:70,minimum:200}],packaging:{items:[]},purchases:[]};
 const tasks=actionTasks(state,'2026-11-06');
 assert.equal(tasks[0].priority,0);
 assert.match(tasks[0].label,/atrasado/);
 assert.ok(tasks.some(t=>t.kind==='stock'&&t.route==='filamentos'));
 assert.ok(tasks.some(t=>t.kind==='cobro'&&t.route==='pedidos'));
 const html=taskCenterMarkup(state,helpers);
 assert.match(html,/data-task-route="filamentos"/);
 assert.match(html,/Resolver/);
});
test('La ficha de cliente calcula cobros y repeticiones sin modificar ventas',()=>{
 const state={sales:[{row:11,client:'Cliente Prueba',product:'Portarretrato',gross:5000,paidAmount:2000,balance:3000,status:'Por hacer',quantity:1,date:'2026-11-06'},
  {row:12,client:'cliente prueba',product:'Esfera',gross:2000,paidAmount:2000,balance:0,status:'Entregado',quantity:1,date:'2026-11-06'}]};
 const client=customerOrders(state,'Cliente Prueba');
 assert.equal(client.orders.length,2);assert.equal(client.balance,3000);assert.equal(client.paid,4000);
 assert.equal(client.sales,7000);
 const html=clientDetailMarkup(state,'Cliente Prueba',helpers);
 assert.match(html,/Saldo pendiente/);
 assert.match(html,/data-detail-action="repeat-order"/);
});
test('Rentabilidad por producto distribuye utilidades reales entre líneas',()=>{
 const state={sales:[{status:'Entregado',gross:12000,profitAfterPackaging:6000,items:[
  {code:'A',product:'Esfera',subtotal:8000,quantity:2},
  {code:'B',product:'Marco',subtotal:4000,quantity:1}
 ]}]};
 const list=productProfitability(state);
 assert.equal(list.length,2);
 assert.equal(list.find(x=>x.code==='A').profit,4000);
 assert.equal(list.find(x=>x.code==='B').sales,4000);
 assert.match(profitabilityMarkup(state,helpers),/Rentabilidad por producto/);
});
test('La búsqueda unificada encuentra compras, filamentos, materiales y clientes',()=>{
 const state={insights:{searchItems:[],customers:[{name:'Ana',orders:2}]},
  sales:[{row:8,client:'Ana',product:'Esfera',status:'Imprimiendo'}],
  inventory:[{color:'Rosa pastel',available:500}],
  purchases:[{description:'Papel fotográfico',supplier:'Tienda',received:false}],
  products:[{code:'ABC',name:'Portafoto',active:true}],packaging:{items:[{kind:'insumo',name:'Láminas',available:20}]}};
 const items=comprehensiveSearchItems(state);
 for(const route of ['pedidos','filamentos','compras','catalogo','clientes','empaques'])assert.ok(items.some(x=>x.route===route),route);
 assert.match(searchResults(items,'rosa',helpers),/data-search-go="filamentos"/);
 assert.match(searchResults(items,'papel',helpers),/data-search-go="compras"/);
});
test('Tablas compactas mantienen los botones de edición, entrega y cobro',()=>{
 assert.match(filamentListTable([{color:'Blanco',available:500,physical:600,reserved:100,minimum:200}],helpers),/data-action="edit-filament-tone"/);
 assert.match(orderListTable([{row:9,product:'Esfera',client:'Ana',gross:2500,status:'Por hacer',payment:'Pendiente',balance:2500}],helpers,{canPay:true,canEdit:true}),/data-action="payment"/);
 assert.match(purchaseListTable([{row:8,category:'Filamento',color:'Blanco',received:false,grams:1000,total:10000}],helpers),/data-received="8"/);
});
test('Pedidos guiados y tableros tienen mecanismos accesibles en móvil',()=>{
 assert.deepEqual(ORDER_FLOW_STEPS.map(x=>x.name),['Productos','Cliente','Confirmación']);
 const styles=readFileSync(new URL('../public/styles.css',import.meta.url),'utf8');
 const code=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(styles,/\.order-flow-steps/);assert.match(styles,/\.view-toggle/);
 assert.match(styles,/\.module-subnav/);assert.match(styles,/\.task-center/);
 assert.match(code,/data-production-status/);
 assert.match(code,/data-production-stage/);
 assert.match(code,/case 'set-view-mode'/);
});
test('Productos tienen hasta tres campos configurables con validación de servidor',()=>{
 const data=testState();
 applyDatabaseAction(data,'set-energy',{averageWatts:150});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:200});
 const row=data.state.products.find(x=>x.code==='DEMO-004').row;
 applyDatabaseAction(data,'patch-product',{row,personalizationFields:[
  {label:'Nombre a imprimir',type:'text',required:true,placeholder:'Ej. Emma'},
  {label:'Fecha especial',type:'date',required:false,placeholder:''}
 ]});
 const product=data.state.products.find(x=>x.row===row);
 assert.equal(product.personalizationFields.length,2);
 const stock=projectDatabaseState(data).inventory.map(x=>[x.color,x.available]);
 assert.throws(()=>applyDatabaseAction(data,'create-order',{
  items:[{code:'DEMO-004',quantity:1,price:1500,colors:['Blanco']}],
  client:'Cliente prueba',date:'2026-11-06',boleta:'No',status:'Por hacer',payment:'Pendiente'
 }),/Personalización obligatoria/);
 const result=applyDatabaseAction(data,'create-order',{
  items:[{code:'DEMO-004',quantity:1,price:1500,colors:['Blanco'],
    personalization:[{label:'Nombre a imprimir',value:'Emma'},{label:'Fecha especial',value:'2026-11-15'}]}],
  client:'Cliente prueba',date:'2026-11-06',boleta:'No',status:'Por hacer',payment:'Pendiente'
 });
 const order=data.state.sales.find(x=>x.row===result.row);
 assert.deepEqual(order.items[0].personalization.map(x=>x.value),['Emma','2026-11-15']);
 assert.deepEqual(data.lockedCosts[result.row].items[0].personalization.map(x=>x.value),['Emma','2026-11-15']);
 assert.ok(projectDatabaseState(data).inventory.find(x=>x.color==='Blanco').available<stock.find(x=>x[0]==='Blanco')[1]);
 assert.throws(()=>applyDatabaseAction(data,'patch-product',{row,personalizationFields:[
  {label:'A',type:'text'},{label:'A',type:'text'}
 ]}),/No repitas/);
});
test('Fecha de entrega acepta formatos históricos y nuevo ISO',()=>{
 assert.equal(isoDay('05/11/2026'),'2026-11-05');
 assert.equal(isoDay('2026-11-06'),'2026-11-06');
});
