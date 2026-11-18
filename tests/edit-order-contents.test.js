import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {renderMultiOrderForm} from '../public/order-lines.js';
import {readFileSync} from 'node:fs';

const setup=()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{clpPerKwh:250,effectiveFrom:'2026-01-01'});
 const pack=applyDatabaseAction(data,'package-item',{name:'Bolsa 10 x 15',initial:80,initialUnitCost:14,minimum:0});
 applyDatabaseAction(data,'patch-product',{row:9,defaultPackaging:{code:pack.code,quantityPerUnit:1}});
 const created=applyDatabaseAction(data,'create-order',{
  items:[{code:'DEMO-004',quantity:2,price:1500,colors:['Blanco']}],
  client:'Cliente prueba',date:'2026-11-05',boleta:'No',status:'Por hacer',
  payment:'Pendiente',rushFee:0,detail:'Nombre: Emilia'
 });
 return {data,row:created.row,code:pack.code};
};
const existing=(data,row)=>data.state.sales.find(o=>Number(o.row)===row);
const payload=(data,row,overrides={})=>{
 const o=existing(data,row);
 return {row,items:[{code:'DEMO-004',quantity:1,price:1500,colors:['Blanco']}],
  client:o.client,phone:o.phone||'',delivery:o.delivery||'',detail:o.detail||'',
  date:'2026-11-05',boleta:o.boleta,status:o.status,rushFee:Number(o.rushFee)||0,
  expectedVersion:Number(o.contentsVersion)||0,expectedGross:Number(o.gross),
  expectedPaid:Number(o.paidAmount),expectedStatus:o.status,...overrides};
};

test('Editar agrega y reduce líneas sin cambiar row, pagos, bolsas ni duplicar ventas',()=>{
 const {data,row,code}=setup();
 applyDatabaseAction(data,'extras',{type:'payment',orderRow:row,amount:500,
  date:'2026-11-05',note:'Abono inicial'});
 const original=structuredClone(existing(data,row));
 const beforeCount=data.state.sales.length;
 const purchasesBefore=structuredClone(data.state.purchases);
 const paymentsBefore=structuredClone(data.state.extras.payments);
 const cashBefore=structuredClone(data.state.extras.cashByMonth);
 const previousMonthGross=data.state.months.reduce((sum,m)=>sum+(Number(m.sales)||0),0);
 const beforeStock=projectDatabaseState(data).inventory.find(i=>i.color==='Blanco').reserved;
 const beforePackage=projectDatabaseState(data).packaging.items.find(i=>i.code===code).reserved;
 const result=applyDatabaseAction(data,'edit-order-contents',payload(data,row,{
  items:[
   {code:'DEMO-004',quantity:1,price:1500,colors:['Blanco']},
   {code:'DEMO-004',quantity:2,price:1500,colors:['Rojo']}
  ],detail:'Nombres: Emilia, Sofía y Ana'
 }));
 const updated=existing(data,row);
 assert.equal(result.row,row);
 assert.equal(data.state.sales.length,beforeCount);
 assert.equal(updated.quantity,3);
 assert.equal(updated.items.length,2);
 assert.equal(updated.gross,4500);
 assert.equal(updated.paidAmount,500);
 assert.equal(updated.balance,4000);
 assert.equal(updated.payment,'Abono');
 assert.equal(updated.detail,'Nombres: Emilia, Sofía y Ana');
 assert.equal(updated.date,original.date);
 assert.equal(updated.status,original.status);
 assert.deepEqual(updated.packaging,original.packaging);
 assert.equal(updated.packagingCost,original.packagingCost);
 assert.deepEqual(data.state.extras.payments,paymentsBefore);
 assert.deepEqual(data.state.extras.cashByMonth,cashBefore);
 assert.deepEqual(data.state.purchases,purchasesBefore);
 assert.equal(projectDatabaseState(data).inventory.find(i=>i.color==='Blanco').reserved,
  beforeStock-42);
 assert.equal(projectDatabaseState(data).inventory.find(i=>i.color==='Rojo').reserved>=84,true);
 assert.equal(projectDatabaseState(data).packaging.items.find(i=>i.code===code).reserved,beforePackage);
 assert.equal(data.state.months.reduce((sum,m)=>sum+(Number(m.sales)||0),0),previousMonthGross+1500);
 assert.equal(updated.contentsVersion,1);
 assert.equal(updated.contentsHistory.length,1);
 assert.equal(updated.contentsHistory[0].gross,original.gross);
 assert.equal(data.lockedCosts[row].quantity,3);
 assert.equal(updated.profitAfterPackaging,updated.profit-updated.packagingCost);
});

test('Reducir tres piezas a una libera reservas y conserva materiales de la receta anterior',()=>{
 const {data,row}=setup();
 const original=structuredClone(existing(data,row));
 const reserved=projectDatabaseState(data).inventory.find(i=>i.color==='Blanco').reserved;
 const response=applyDatabaseAction(data,'edit-order-contents',payload(data,row));
 const now=existing(data,row);
 assert.equal(response.gross,1500);
 assert.equal(now.quantity,1);
 assert.equal(now.totalGrams,original.totalGrams/2);
 assert.equal(now.cost,Math.round(original.cost/2*100)/100);
 assert.equal(projectDatabaseState(data).inventory.find(i=>i.color==='Blanco').reserved,reserved-original.totalGrams/2);
 assert.equal(now.gross-now.paidAmount,now.balance);
 assert.equal(now.packaging.length,1); // Las bolsas se pueden corregir por separado.
});

test('No permite reducir la venta por debajo de pagos recibidos',()=>{
 const {data,row}=setup();
 applyDatabaseAction(data,'extras',{type:'payment',orderRow:row,amount:1800,date:'2026-11-05'});
 const original=structuredClone(existing(data,row));
 assert.throws(()=>applyDatabaseAction(data,'edit-order-contents',payload(data,row)),/menor que lo ya pagado/);
 assert.deepEqual(existing(data,row),original);
});
test('Protege contra ediciones antiguas de otro dispositivo',()=>{
 const {data,row}=setup();
 const stale=payload(data,row);
 applyDatabaseAction(data,'edit-order-contents',stale);
 assert.throws(()=>applyDatabaseAction(data,'edit-order-contents',stale),/cambió desde/);
 assert.equal(existing(data,row).contentsVersion,1);
});
test('Hasta Impreso inclusive permite editar sin perder pagos y ajusta consumo del filamento impreso',()=>{
 const {data,row}=setup();
 applyDatabaseAction(data,'extras',{type:'payment',orderRow:row,amount:500,date:'2026-11-05'});
 applyDatabaseAction(data,'patch-order',{row,status:'Impreso'});
 const before=structuredClone(existing(data,row));
 const payments=structuredClone(data.state.extras.payments);
 const stockBefore=projectDatabaseState(data).inventory.find(x=>x.color==='Blanco');
 assert.ok(stockBefore.printed>=before.totalGrams);
 const result=applyDatabaseAction(data,'edit-order-contents',payload(data,row,{
  items:[{code:'DEMO-004',quantity:3,price:1500,colors:['Blanco']}]
 }));
 const edited=existing(data,row),stockAfter=projectDatabaseState(data).inventory.find(x=>x.color==='Blanco');
 assert.equal(result.row,row);
 assert.equal(edited.status,'Impreso');
 assert.equal(edited.quantity,3);
 assert.equal(edited.paidAmount,500);
 assert.equal(edited.balance,4000);
 assert.deepEqual(data.state.extras.payments,payments);
 assert.equal(stockAfter.printed,stockBefore.printed+edited.totalGrams-before.totalGrams);
 assert.equal(stockAfter.reserved,stockBefore.reserved);
 assert.equal(stockAfter.physical,stockBefore.physical-before.totalGrams/2);
 assert.equal(edited.contentsVersion,1);
});
test('No modifica contenido de pedidos Por entregar, Entregados, Cancelados o con diezmo entregado',()=>{
 for(const status of ['Por entregar','Entregado','Cancelado']){
  const {data,row}=setup();
  applyDatabaseAction(data,'patch-order',{row,status});
  const before=structuredClone(existing(data,row));
  assert.throws(()=>applyDatabaseAction(data,'edit-order-contents',payload(data,row)),/hasta Impreso inclusive/);
  assert.deepEqual(existing(data,row),before);
 }
 const other=setup();
 other.data.state.sales.find(o=>o.row===other.row).titheDone=true;
 assert.throws(()=>applyDatabaseAction(other.data,'edit-order-contents',payload(other.data,other.row)),/diezmo/);
});
test('Un grupo de pedidos se conserva y no permite cambiar de cliente sin desagrupar',()=>{
 const {data,row}=setup();
 const second=applyDatabaseAction(data,'create-order',{
  items:[{code:'DEMO-004',quantity:1,price:1500,colors:['Rojo']}],
  client:'Cliente prueba',date:'2026-11-05',boleta:'No',status:'Por hacer',
  payment:'Pendiente'
 });
 applyDatabaseAction(data,'group-orders',{rows:[row,second.row]});
 assert.throws(()=>applyDatabaseAction(data,'edit-order-contents',payload(data,row,{client:'Otra persona'})),/desagrupa/);
 applyDatabaseAction(data,'edit-order-contents',payload(data,row,{detail:'Nombre corregido'}));
 assert.deepEqual(data.state.orderGroups[0].rows.sort((a,b)=>a-b),[row,second.row].sort((a,b)=>a-b));
});
test('Formulario de edición precarga fecha, productos, observaciones y recargo',()=>{
 const field=(label,name,type,config={})=>'<input name="'+name+'" value="'+(config.value??'')+'">';
 const html=renderMultiOrderForm({},{
  editing:true,date:'04/11/2026',status:'Imprimiendo',client:'Cliente',
  rushFee:200,urgencyNote:'Urgente',detail:'Nombre: Sofía'
 },{field,numberField:(label,name,config)=>field(label,name,'number',config),submitFooter:label=>'<button>'+label+'</button>',today:()=>'2026-11-05'});
 assert.match(html,/Guardar cambios del pedido/);
 assert.match(html,/2026-11-04/);
 assert.match(html,/Nombre: Sofía/);
 assert.match(html,/Conservaremos el número/);
});

test('El editor completo aparece en Impreso y deja precios solamente en Por entregar o Entregado',()=>{
 const client=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(client,/\['Por hacer','Imprimiendo','Impreso'\]\.includes\(o\.status\)\?\x60<button/);
 assert.match(client,/\['Por entregar','Entregado'\]\.includes\(o\.status\)\?\x60<button/);
 assert.match(client,/Puedes editar el contenido hasta el estado Impreso inclusive/);
 assert.match(client,/Este pedido figura como Impreso/);
});
