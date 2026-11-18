import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {commercialState,publicCatalog,contactKey,customerGrowth,upsertPrinter} from '../public/phase3-commercial.js';

const sample=()=>createImportedState(makeDemoStore().snapshot());
const clone=x=>structuredClone(x);
test('Vitrina pública permanece vacía hasta autorizar explícitamente un SKU',()=>{
 const data=sample(),before={sales:clone(data.state.sales),products:clone(data.state.products),purchases:clone(data.state.purchases),waste:clone(data.state.wasteLogs)};
 assert.deepEqual(publicCatalog(data).items,[]);
 assert.equal(commercialState(data).publicPhone,'');
 const first=data.state.products.find(p=>!p.isVariant);
 assert.ok(first);
 const result=applyDatabaseAction(data,'publish-product',{code:first.code,published:true});
 assert.equal(result.published,true);
 const publicData=publicCatalog(data);
 assert.equal(publicData.total,1);
 assert.equal(publicData.items[0].code,first.code);
 assert.equal(publicData.items[0].price,first.price);
 assert.deepEqual(data.state.sales,before.sales);
 assert.deepEqual(data.state.products,before.products);
 assert.deepEqual(data.state.purchases,before.purchases);
 assert.deepEqual(data.state.wasteLogs,before.waste);
});
test('Solo se exponen los campos expresamente públicos; nunca clientes ni costos ni credenciales',()=>{
 const data=sample(),p=data.state.products[0];
 p.imageUrl='https://res.cloudinary.com/example/image/upload/ornament.png';
 p.privateNote='Información secreta';
 data.state.sales[0].client='Persona confidencial';
 p.unitCost=9876;p.filamentCost=123;p.profit=7777;p.magnets=6;
 applyDatabaseAction(data,'publish-product',{code:p.code,published:true});
 applyDatabaseAction(data,'public-catalog-settings',{publicPhone:'+56 9 1234 5678'});
 const feed=JSON.stringify(publicCatalog(data));
 for(const text of ['Información secreta','Persona confidencial','unitCost','filamentCost','profit','gross','materials','sales','purchase','stock','9876']){
  assert.ok(!feed.includes(text),'No debe filtrarse '+text);
 }
 assert.ok(feed.includes('https://res.cloudinary.com/'));
 assert.ok(feed.includes('56912345678'));
 applyDatabaseAction(data,'publish-product',{code:p.code,published:false});
 assert.equal(publicCatalog(data).total,0);
});
test('Una variante desactivada no se publica y la base archivada desaparece',()=>{
 const data=sample(),p=data.state.products[0];
 data.state.products.push({...p,code:'PRIV-VARIANT',baseCode:p.code,isVariant:true,active:false,price:99000});
 applyDatabaseAction(data,'publish-product',{code:p.code,published:true});
 assert.equal(publicCatalog(data).items[0].variants.some(x=>x.code==='PRIV-VARIANT'),false);
 p.archivedAt='2026-11-18T10:00:00Z';
 assert.equal(publicCatalog(data).total,0);
});
test('Publicación requiere producto principal activo y WhatsApp válido',()=>{
 const data=sample();
 assert.throws(()=>applyDatabaseAction(data,'publish-product',{code:'INVENTADO',published:true}),/producto principal activo/);
 assert.throws(()=>applyDatabaseAction(data,'public-catalog-settings',{publicPhone:'123abc'}),/9 y 15 dígitos/);
 assert.throws(()=>applyDatabaseAction(data,'public-catalog-settings',{publicPhone:'https://example.org/attack'}),/9 y 15 dígitos/);
});
test('CRM guarda canal, seguimiento y consentimiento expreso sin inventar compras',()=>{
 const data=sample(),client=data.state.sales.find(o=>o.status!=='Cancelado').client;
 const beforeSales=clone(data.state.sales),beforeStock=clone(data.state.inventory.map(x=>({color:x.color,initial:x.initial})));
 const result=applyDatabaseAction(data,'save-contact',{
  name:client,channel:'Instagram',followUpDate:'2026-11-20',note:'Volver a contactar por portafotos',
  marketingConsent:true});
 assert.equal(result.channel,'Instagram');
 assert.equal(projectDatabaseState(data).commercial.contacts[contactKey(client)].marketingConsent,true);
 assert.deepEqual(data.state.sales,beforeSales);
 assert.deepEqual(data.state.inventory.map(x=>({color:x.color,initial:x.initial})),beforeStock);
 const projected=projectDatabaseState(data);
 const model=customerGrowth(projected,projected.commercial);
 assert.ok(model.clients.find(x=>contactKey(x.name)===contactKey(client)).channel==='Instagram');
 assert.ok(model.channels.some(x=>x.channel==='Instagram'));
});
test('El CRM no mezcla identidades homónimas con distintos teléfonos',()=>{
 const data=sample();
 data.state.sales.push({...data.state.sales[0],row:999,phone:'56988888888'});
 data.state.sales[0].phone='56911111111';
 const client=data.state.sales[0].client;
 assert.throws(()=>applyDatabaseAction(data,'save-contact',{name:client}),/varios teléfonos/);
});
test('Validaciones del CRM evitan fechas imposibles y mensajes comerciales sin autorización',()=>{
 const data=sample(),client=data.state.sales[0].client;
 assert.throws(()=>applyDatabaseAction(data,'save-contact',{name:client,channel:'Inventado'}),/Canal comercial/);
 assert.throws(()=>applyDatabaseAction(data,'save-contact',{name:client,followUpDate:'2026-02-30'}),/Fecha de seguimiento/);
 const record=applyDatabaseAction(data,'save-contact',{name:client,followUpDate:'2026-11-18'});
 assert.equal(record.marketingConsent,false);
});
test('Embudo separa cotizaciones abiertas y decididas sin sumar borradores como ventas',()=>{
 const state={insights:{customers:[]},quoteDrafts:[
  {status:'Borrador'},{status:'Enviada'},{status:'Aceptada'},{status:'Rechazada'},{status:'Aceptada'}]};
 const view=customerGrowth(state,{contacts:{}});
 assert.equal(view.quotes.Borrador,1);
 assert.equal(view.quotes.Enviada,1);
 assert.equal(view.quotes.total,5);
 assert.equal(view.quotes.conversion,66.67);
});
test('El registro de impresoras es manual y no controla la máquina ni el stock',()=>{
 const data=sample(),before={sales:clone(data.state.sales),products:clone(data.state.products),purchases:clone(data.state.purchases)};
 const created=applyDatabaseAction(data,'save-printer',{
  name:'Ender taller 1',model:'Ender-3 V3 KE',hours:350,status:'Disponible',note:'PLA 0,4'});
 assert.ok(created.id);
 const updated=applyDatabaseAction(data,'save-printer',{
  ...created,hours:351,status:'En mantenimiento'});
 assert.equal(updated.id,created.id);
 assert.equal(projectDatabaseState(data).commercial.printers.length,1);
 assert.equal(projectDatabaseState(data).commercial.printers[0].hours,351);
 assert.throws(()=>upsertPrinter(data,{name:'Ender taller 1',model:'Otra'}),/Ya existe/);
 assert.deepEqual(data.state.sales,before.sales);
 assert.deepEqual(data.state.products,before.products);
 assert.deepEqual(data.state.purchases,before.purchases);
});
test('La vitrina usa únicamente el endpoint público; la app privada conserva control de publicación',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const server=readFileSync(new URL('../server/index.js',import.meta.url),'utf8');
 const publicUi=readFileSync(new URL('../public/catalogo-publico.js',import.meta.url),'utf8');
 assert.match(server,/pathname==='\/api\/public\/catalog'/);
 assert.match(server,/publicCatalog\(payload\)/);
 assert.doesNotMatch(publicUi.replace(/\/\/[^\n]*/g,''),/\/api\/state|apikey|service_role|adminSecret/i);
 assert.match(app,/dataBackend==='postgres'/);
 assert.match(app,/\/api\/commercial\/publish/);
 assert.match(app,/\/api\/commercial\/contacts/);
 assert.match(app,/\/api\/commercial\/printers/);
});
