import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,projectDatabaseState,applyDatabaseAction} from '../server/postgres-state.js';
import {orderTotal} from '../public/order-lines.js';
import {deriveCustomers,computeProduction} from '../server/insights.js';

function setup(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 data.state.extras={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
 return data;
}
const lines=[
 {code:'DEMO-001',quantity:2,price:6000,colors:['Blanco','Dorado']},
 {code:'DEMO-002',quantity:1,price:7500,colors:['Rojo','Blanco']}
];
function addOrder(data,other={}){
 return applyDatabaseAction(data,'create-order',{
  items:lines,client:'Comprador multi',date:'2026-11-04',
  boleta:'Sí',status:'Por hacer',payment:'Pendiente',
  rushFee:2500,urgencyNote:'Entrega urgente',...other
 });
}
function month(data){
 return data.state.months.find(m=>m.monthId==='2026-11'||m.index===0);
}

test('Un pedido agrupa varios artículos con cantidades, colores y precio independiente',()=>{
 const data=setup(),salesBefore=data.state.sales.length;
 const baseline=month(data).sales;
 const result=addOrder(data);
 assert.equal(data.state.sales.length,salesBefore+1);
 assert.equal(result.items,2);
 const order=data.state.sales.find(o=>o.row===result.row);
 assert.equal(order.items.length,2);
 assert.equal(order.items[0].subtotal,12000);
 assert.equal(order.items[1].subtotal,7500);
 assert.equal(order.subtotal,19500);
 assert.equal(order.rushFee,2500);
 assert.equal(order.gross,22000);
 assert.equal(order.balance,22000);
 assert.equal(order.payment,'Pendiente');
 assert.equal(order.quantity,3);
 assert.equal(order.totalGrams,56);
 assert.equal(order.colors.find(c=>c.color==='Blanco').grams,36);
 assert.equal(order.colors.find(c=>c.color==='Dorado').grams,8);
 assert.equal(order.colors.find(c=>c.color==='Rojo').grams,12);
 assert.equal(month(data).sales-baseline,22000);
 assert.equal(order.iva,Math.round(22000*.19/1.19*100)/100);
 assert.ok(order.cost>0);
 assert.equal(data.lockedCosts[result.row].items.length,2);
 const projected=projectDatabaseState(data);
 assert.ok(projected.inventory.find(i=>i.color==='Blanco').reserved>=36);
});

test('Cambiar precios y recargo no altera catálogo, costos congelados, stock ni histórico',()=>{
 const data=setup(),result=addOrder(data),row=result.row;
 const order=data.state.sales.find(o=>o.row===row);
 const baseline=month(data).sales;
 const before={
  catalog:data.state.products.map(p=>[p.code,p.price]),
  stock:projectDatabaseState(data).inventory.map(i=>[i.color,i.available]),
  cost:order.cost,frozen:data.lockedCosts[row].cost
 };
 const r=applyDatabaseAction(data,'patch-order-pricing',{
  row,prices:[5000,8000],rushFee:3000,urgencyNote:'Mismo día'
 });
 assert.equal(r.gross,21000);
 assert.equal(order.gross,21000);
 assert.equal(order.subtotal,18000);
 assert.equal(order.rushFee,3000);
 assert.equal(order.urgencyNote,'Mismo día');
 assert.equal(order.items[0].unitPrice,5000);
 assert.equal(order.items[1].unitPrice,8000);
 assert.equal(order.balance,21000);
 assert.equal(order.priceHistory.length,1);
 assert.equal(order.priceHistory[0].gross,22000);
 assert.equal(month(data).sales,baseline-1000);
 assert.equal(order.cost,before.cost);
 assert.equal(data.lockedCosts[row].cost,before.frozen);
 assert.deepEqual(data.state.products.map(p=>[p.code,p.price]),before.catalog);
 assert.deepEqual(projectDatabaseState(data).inventory.map(i=>[i.color,i.available]),before.stock);
});

test('Rechaza rebajar el pedido bajo lo ya abonado y no modifica finanzas',()=>{
 const data=setup(),{row}=addOrder(data);
 applyDatabaseAction(data,'extras',{type:'payment',orderRow:row,amount:10000,date:'2026-11-04'});
 const old=month(data).sales,order=data.state.sales.find(o=>o.row===row);
 assert.throws(()=>applyDatabaseAction(data,'patch-order-pricing',{
  row,prices:[1000,1000],rushFee:0
 }),/no puede quedar por debajo de lo ya pagado/);
 assert.equal(month(data).sales,old);
 assert.equal(order.gross,22000);
 assert.equal(order.balance,12000);
 assert.equal(order.items[0].unitPrice,6000);
 assert.equal(order.priceHistory,undefined);
});

test('Cancelar pedido multiproducto libera stock y retira venta del mes',()=>{
 const data=setup(),baseline=month(data).sales;
 const {row}=addOrder(data);
 applyDatabaseAction(data,'patch-order',{row,status:'Cancelado'});
 assert.equal(month(data).sales,baseline);
 assert.equal(data.state.sales.find(o=>o.row===row).status,'Cancelado');
 assert.throws(()=>applyDatabaseAction(data,'patch-order-pricing',{
  row,prices:[6000,7500],rushFee:0
 }),/pedido cancelado/);
});

test('El empaque predeterminado se consolida en una sola compra de inventario',()=>{
 const data=setup();
 const pkg=applyDatabaseAction(data,'package-item',{name:'Bolsa',initial:20,initialUnitCost:15,minimum:0});
 for(const code of ['DEMO-001','DEMO-002']){
  data.state.products.find(p=>p.code===code).defaultPackaging={code:pkg.code,quantityPerUnit:1};
 }
 const {row}=addOrder(data);
 const order=data.state.sales.find(o=>o.row===row);
 assert.equal(order.packaging.length,1);
 assert.equal(order.packaging[0].quantity,3);
 assert.equal(order.packagingCost,45);
 assert.equal(projectDatabaseState(data).packaging.items[0].available,17);
 assert.equal(order.profitAfterPackaging,order.profit-45);
});

test('El sistema admite pedidos antiguos de un producto y permite modificarles el precio',()=>{
 const data=setup(),before=month(data).sales;
 const {row}=applyDatabaseAction(data,'create-order',{
  code:'DEMO-002',quantity:2,price:6500,colors:['Rojo','Blanco'],
  client:'Histórico',date:'2026-11-04',boleta:'No',status:'Por hacer',payment:'Pendiente'
 });
 const order=data.state.sales.find(o=>o.row===row);
 assert.equal(order.items,undefined);
 applyDatabaseAction(data,'patch-order-pricing',{row,prices:[8000],rushFee:1500});
 assert.equal(order.price,8000);
 assert.equal(order.gross,17500);
 assert.equal(order.balance,17500);
 assert.equal(order.costFrozen,true);
 assert.equal(month(data).sales,before+17500);
});

test('Resumen comercial cuenta un pedido, dos productos y horas de ambos',()=>{
 const data=setup();addOrder(data);
 const output=projectDatabaseState(data);
 const customer=deriveCustomers(output.sales).find(c=>c.name==='Comprador multi');
 assert.equal(customer.orders,1);
 assert.equal(customer.totalUnits,3);
 assert.ok(customer.products.includes('Templo decorativo 10 cm'));
 assert.ok(customer.products.includes('Esfera navideña personalizada'));
 const production=computeProduction(output.sales,output.products,'2026-11-04');
 const current=production.columns.find(c=>c.status==='Por hacer').orders.find(x=>x.client==='Comprador multi');
 assert.equal(current.items.length,2);
 assert.equal(current.hours,5.5);
});

test('Validaciones de líneas y cálculo puro de IVA y total',()=>{
 const data=setup();
 assert.throws(()=>addOrder(data,{items:[]}),/Agrega entre 1 y 15 productos/);
 assert.throws(()=>addOrder(data,{items:[{code:'DEMO-001',quantity:0,price:1000}]}),/cantidad/);
 assert.throws(()=>addOrder(data,{items:[{code:'INEXISTENTE',quantity:1,price:1000}]}),/no está disponible/);
 assert.throws(()=>addOrder(data,{items:lines,rushFee:-100}),/recargo de urgencia/);
 assert.throws(()=>addOrder(data,{items:lines,status:'Cancelado'}),/Estado de pedido inválido/);
 assert.deepEqual(orderTotal([{quantity:2,price:6000},{quantity:1,price:7500}],2500,'No'),
  {subtotal:19500,gross:22000,vat:0,net:22000});
});
