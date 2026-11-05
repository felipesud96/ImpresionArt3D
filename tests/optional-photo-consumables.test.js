import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {optionalSupplyFor,calculateOptionalSupply,validateOptionalSupply} from '../public/optional-supply.js';

function fixture(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-01-01',clpPerKwh:250});
 const paper=applyDatabaseAction(data,'package-item',{
  kind:'insumo',name:'Papel fotográfico A4 brillante',initial:20,initialUnitCost:120,minimum:2
 });
 const bag=applyDatabaseAction(data,'package-item',{
  kind:'empaque',name:'Bolsa celofán',initial:20,initialUnitCost:14,minimum:2
 });
 applyDatabaseAction(data,'patch-product',{
  row:9,price:3000,
  defaultPackaging:{code:bag.code,quantityPerUnit:1},
  optionalSupply:{code:paper.code,label:'Fotografía impresa',unitsPerSelection:1,pricePerSelection:500}
 });
 return {data,paper:paper.code,bag:bag.code};
}
function create(data,addOnUnits=2){
 return applyDatabaseAction(data,'create-order',{client:'Cliente de prueba',
  date:'2026-11-05',status:'Por hacer',boleta:'No',payment:'Pendiente',
  items:[{code:'DEMO-004',quantity:4,price:3000,colors:['Blanco'],addOnUnits}]
 });
}
test('Papel fotográfico se registra como insumo y no es obligatorio en venta sin foto',()=>{
 const {data,paper}=fixture();
 const item=data.state.packaging.items.find(x=>x.code===paper);
 assert.equal(item.kind,'insumo');
 const option=optionalSupplyFor(data.state.products.find(p=>p.code==='DEMO-004'),data.state.products);
 assert.equal(option.label,'Fotografía impresa');
 const created=create(data,0);
 const order=data.state.sales.find(x=>x.row===created.row);
 assert.equal(order.gross,12000);
 assert.equal(order.packaging.some(x=>x.code===paper),false);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===paper).available,20);
});

test('Cuatro porta fotos, dos con foto: venta $13.000 y solo dos hojas reservadas',()=>{
 const {data,paper,bag}=fixture();
 const beforePurchases=data.state.purchases.length;
 const created=create(data);
 const order=data.state.sales.find(x=>x.row===created.row);
 assert.equal(order.gross,13000);
 assert.equal(order.quantity,4);
 assert.equal(order.items[0].baseUnitPrice,3000);
 assert.equal(order.items[0].optionalSupply.units,2);
 assert.equal(order.items[0].optionalSupply.consumed,2);
 assert.equal(order.items[0].optionalSupply.saleAmount,1000);
 assert.equal(order.packagingCost,296);
 assert.equal(order.profitAfterPackaging,order.profit-296);
 const stock=projectDatabaseState(data).packaging.items;
 assert.equal(stock.find(x=>x.code===paper).reserved,2);
 assert.equal(stock.find(x=>x.code===bag).reserved,4);
 assert.equal(data.state.purchases.length,beforePurchases);
 assert.equal(data.state.products.find(x=>x.code==='DEMO-004').price,3000);
});

test('Editar bolsas no borra papel reservado para fotos ni duplica compras',()=>{
 const {data,paper,bag}=fixture(),created=create(data);
 const before=data.state.purchases.length;
 applyDatabaseAction(data,'package-order',{row:created.row,lines:[{code:bag,quantity:1}]});
 const order=data.state.sales.find(x=>x.row===created.row);
 assert.equal(order.packagingCost,254);
 assert.equal(order.packaging.find(x=>x.code===paper).quantity,2);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===paper).reserved,2);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===bag).reserved,1);
 assert.equal(data.state.purchases.length,before);
});

test('El consumo fraccionario reduce solo la cantidad equivalente de papel',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-01-01',clpPerKwh:250});
 const paper=applyDatabaseAction(data,'package-item',{
  kind:'insumo',name:'Hoja A4',initial:20,initialUnitCost:160,minimum:0
 });
 applyDatabaseAction(data,'patch-product',{
  row:9,optionalSupply:{code:paper.code,label:'Foto 5x6',unitsPerSelection:0.25,pricePerSelection:0}
 });
 const created=applyDatabaseAction(data,'create-order',{
  client:'Cliente',date:'2026-11-05',status:'Por hacer',boleta:'No',
  items:[{code:'DEMO-004',quantity:4,price:1500,colors:['Blanco'],addOnUnits:3}]
 });
 const order=data.state.sales.find(x=>x.row===created.row);
 assert.equal(order.gross,6000);
 assert.equal(order.packagingCost,120);
 assert.equal(order.packaging.find(x=>x.code===paper.code).quantity,0.75);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===paper.code).available,19.25);
});

test('No se puede solicitar más fotos que productos ni usar un empaque como insumo',()=>{
 const {data,bag}=fixture();
 assert.throws(()=>create(data,5),/fotografía/);
 assert.throws(()=>validateOptionalSupply({code:bag,unitsPerSelection:1,pricePerSelection:100},data.state.packaging.items),/insumo adicional/);
 assert.throws(()=>calculateOptionalSupply(null,1,2,data.state.packaging.items),/no tiene fotografía/);
 assert.throws(()=>applyDatabaseAction(data,'package-item',{
  kind:'desconocido',name:'Otro',initial:0,initialUnitCost:0,minimum:0
 }),/Tipo de material inválido/);
});

test('Editar pedido de dos a tres fotografías conserva la bolsa previamente corregida',()=>{
 const {data,paper,bag}=fixture(),created=create(data,2);
 applyDatabaseAction(data,'package-order',{row:created.row,lines:[{code:bag,quantity:1}]});
 const original=data.state.sales.find(x=>x.row===created.row);
 const updated=applyDatabaseAction(data,'edit-order-contents',{
  row:created.row,expectedVersion:original.contentsVersion||0,
  expectedGross:original.gross,expectedPaid:original.paidAmount,expectedStatus:original.status,
  client:original.client,detail:'Con fotografía',date:'2026-11-05',
  boleta:original.boleta,status:original.status,payment:'Pendiente',
  items:[{code:'DEMO-004',quantity:4,price:3000,colors:['Blanco'],addOnUnits:3}]
 });
 const order=data.state.sales.find(x=>x.row===created.row);
 assert.equal(updated.row,created.row);
 assert.equal(order.gross,13500);
 assert.equal(order.packaging.find(x=>x.code===bag).quantity,1);
 assert.equal(order.packaging.find(x=>x.code===paper).quantity,3);
 assert.equal(order.packagingCost,374);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===paper).reserved,3);
 assert.equal(data.state.sales.filter(x=>x.row===created.row).length,1);
 assert.equal(order.contentsVersion,1);
});


test('Corregir papel registrado como empaque mantiene compras, costo y stock',()=>{
 const {data,bag}=fixture();
 const paper=applyDatabaseAction(data,'package-item',{name:'Papel foto mal clasificado',kind:'empaque',initial:10,initialUnitCost:75,minimum:0});
 const before=projectDatabaseState(data).packaging.items.find(i=>i.code===paper.code);
 const purchases=data.state.purchases.length;
 const changed=applyDatabaseAction(data,'package-item-kind',{code:paper.code,kind:'insumo'});
 const after=projectDatabaseState(data).packaging.items.find(i=>i.code===paper.code);
 assert.equal(changed.kind,'insumo');
 assert.equal(after.kind,'insumo');
 assert.equal(after.available,before.available);
 assert.equal(after.unitCost,before.unitCost);
 assert.equal(data.state.purchases.length,purchases);
 assert.throws(()=>applyDatabaseAction(data,'package-item-kind',{code:bag,kind:'insumo'}),/asociado a productos o pedidos/);
 assert.throws(()=>applyDatabaseAction(data,'package-item-kind',{code:paper.code,kind:'invalido'}),/Tipo de material inválido/);
});
