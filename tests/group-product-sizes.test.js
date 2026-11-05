import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {browseCatalog,productDetail} from '../public/catalog.js';
import {groupExistingProductsBySize,validSizeCm} from '../server/size-groups.js';

function fixture(){
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
 for(const [size,grams,hours,price] of [[10,9,1.3,5000],[15,23.5,2.8,8000],[20,48,3.6,12000]]){
  applyDatabaseAction(data,'create-product',{
   code:'CHR-'+size,name:'Cristo '+size+' cm',dimensions:(size*10)+' mm alto',
   price,hours,imageUrl:'https://example.com/cristo-'+size+'.jpg',
   allowedColors:['Blanco'],colors:[{color:'Blanco',grams}]
  });
 }
 const rows=Object.fromEntries(data.state.products.filter(p=>p.code.startsWith('CHR-')).map(p=>[p.code,p.row]));
 return {data,rows};
}
function group(data){
 applyDatabaseAction(data,'group-existing-sizes',{
  baseCode:'CHR-10',sourceCode:'CHR-15',groupName:'Cristo',baseSizeCm:10,sourceSizeCm:15
 });
 return applyDatabaseAction(data,'group-existing-sizes',{
  baseCode:'CHR-10',sourceCode:'CHR-20',groupName:'Cristo',baseSizeCm:10,sourceSizeCm:20
 });
}

test('Agrupar tres Cristos conserva los SKU, filas, fotos, precios, gramos y horas',()=>{
 const {data,rows}=fixture();
 const before=new Map(data.state.products.filter(p=>p.code.startsWith('CHR-')).map(p=>[p.code,structuredClone(p)]));
 const n=data.state.products.length;
 const result=group(data);
 assert.equal(result.groupMembers,3);
 assert.equal(data.state.products.length,n);
 const base=data.state.products.find(p=>p.code==='CHR-10');
 assert.equal(base.name,'Cristo');
 assert.equal(base.isVariant,false);
 assert.equal(base.variantLabel,'10 cm');
 assert.equal(base.sizeCm,10);
 for(const [size,code] of [[10,'CHR-10'],[15,'CHR-15'],[20,'CHR-20']]){
  const p=data.state.products.find(x=>x.code===code),original=before.get(code);
  assert.equal(p.row,rows[code]);
  assert.equal(p.price,original.price);
  assert.equal(p.grams,original.grams);
  assert.equal(p.hours,original.hours);
  assert.deepEqual(p.colors,original.colors);
  assert.equal(p.imageUrl,original.imageUrl);
  assert.equal(p.dimensions,original.dimensions);
  assert.equal(p.sizeCm,size);
  assert.equal(p.variantLabel,size+' cm');
  if(size!==10){assert.equal(p.isVariant,true);assert.equal(p.baseCode,'CHR-10');}
 }
 const projected=projectDatabaseState(data);
 assert.equal(browseCatalog(projected).items.filter(p=>p.name.toLowerCase().includes('cristo')).length,1);
});

test('Catálogo muestra los tres tamaños como subproductos con sus valores',()=>{
 const {data}=fixture();group(data);
 const view=projectDatabaseState(data);
 const h={esc:v=>String(v),clp:n=>'$'+Number(n).toLocaleString('es-CL'),amount:v=>String(v),icon:()=>'',favorites:[]};
 const html=productDetail(view,'CHR-10',h);
 assert.match(html,/3 tamaños disponibles/);
 assert.match(html,/Editar tamaño/);
 assert.match(html,/10 cm/);
 assert.match(html,/15 cm/);
 assert.match(html,/20 cm/);
 assert.match(html,/12\.000/);
});

test('Pedidos antiguos conservan código, monto y costo congelados tras agrupar',()=>{
 const {data}=fixture();
 const sale=applyDatabaseAction(data,'create-order',{
  code:'CHR-15',quantity:1,price:8000,colors:['Blanco'],
  client:'Cliente anterior',date:'2026-11-05',boleta:'No',status:'Por hacer',
  payment:'Pendiente'
 });
 const original=structuredClone(data.state.sales.find(o=>o.row===sale.row));
 const previousCosts=structuredClone(data.lockedCosts);
 group(data);
 assert.deepEqual(data.state.sales.find(o=>o.row===sale.row),original);
 assert.deepEqual(data.lockedCosts,previousCosts);
 const after=applyDatabaseAction(data,'create-order',{
  code:'CHR-20',quantity:1,price:12000,colors:['Blanco'],
  client:'Cliente nuevo',date:'2026-11-05',boleta:'No',status:'Por hacer',payment:'Pendiente'
 });
 assert.equal(data.state.sales.find(o=>o.row===after.row).code,'CHR-20');
});

test('Editar tamaño y valores mantiene código y fotografía, y evita tamaños duplicados',()=>{
 const {data,rows}=fixture();group(data);
 const before=data.state.products.find(p=>p.code==='CHR-15');
 const photo=before.imageUrl;
 const res=applyDatabaseAction(data,'variant',{
  code:'CHR-15',baseCode:'CHR-10',sizeCm:16,dimensions:'160 mm alto',
  label:'16 cm',mode:'LIBRE',active:true,price:8500,hours:3.1,colors:[{color:'Blanco',grams:26}]
 });
 assert.equal(res.code,'CHR-15');
 assert.equal(before.row,rows['CHR-15']);
 assert.equal(before.sizeCm,16);
 assert.equal(before.variantLabel,'16 cm');
 assert.equal(before.name,'Cristo 16 cm');
 assert.equal(before.dimensions,'160 mm alto');
 assert.equal(before.price,8500);
 assert.equal(before.grams,26);
 assert.equal(before.hours,3.1);
 assert.equal(before.imageUrl,photo);
 assert.throws(()=>applyDatabaseAction(data,'variant',{
  code:'CHR-15',baseCode:'CHR-10',sizeCm:20,
  price:8500,hours:3.1,colors:[{color:'Blanco',grams:26}]
 }),/ya existe otro producto/i);
});

test('Puedo crear otra talla sin sobrescribir los tres Cristo existentes',()=>{
 const {data}=fixture();group(data);
 const n=data.state.products.length;
 const r=applyDatabaseAction(data,'variant',{
  baseCode:'CHR-10',sizeCm:25,dimensions:'250 mm alto',
  mode:'LIBRE',active:true,price:15000,hours:4.5,colors:[{color:'Blanco',grams:60}]
 });
 const created=data.state.products.find(p=>p.code===r.code);
 assert.equal(data.state.products.length,n+1);
 assert.equal(created.isVariant,true);
 assert.equal(created.baseCode,'CHR-10');
 assert.equal(created.sizeCm,25);
 assert.equal(created.variantLabel,'25 cm');
 assert.equal(created.dimensions,'250 mm alto');
 assert.equal(created.price,15000);
});

test('No permite mezclar diseños, paletas distintas, categorías, variantes anidadas o tamaños repetidos',()=>{
 const {data}=fixture();group(data);
 const base=data.state.products.find(p=>p.code==='CHR-10');
 const old=data.state.products.find(p=>p.code==='CHR-15');
 assert.throws(()=>groupExistingProductsBySize(data.state,{
  baseCode:'CHR-10',sourceCode:'CHR-15',baseSizeCm:10,sourceSizeCm:15
 }),/productos principales distintos/);
 assert.throws(()=>groupExistingProductsBySize(data.state,{
  baseCode:'CHR-10',sourceCode:'CHR-20',baseSizeCm:10,sourceSizeCm:20
 }),/productos principales distintos/);
 assert.throws(()=>validSizeCm(0),/tamaño/);
 assert.throws(()=>validSizeCm(201),/tamaño/);
 assert.equal(base.name,'Cristo');
 assert.equal(old.variantLabel,'15 cm');
});
