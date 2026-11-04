import test from 'node:test';
import assert from 'node:assert/strict';
import {planProductImageUpload} from '../server/product-image-upload.js';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction} from '../server/postgres-state.js';

test('Una imagen para un producto nuevo se carga sin exigir registro previo',()=>{
 const plan=planProductImageUpload([{code:'EXISTENTE-001'}],{
  productCode:'esfera-nueva',attachToProduct:false
 });
 assert.deepEqual(plan,{code:'ESFERA-NUEVA',attachToProduct:false});
});

test('El formulario puede guardar después la URL de Cloudinary en el nuevo producto',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 const imageUrl='https://res.cloudinary.com/test/image/upload/imagen.jpg';
 const imagePublicId='impresionart3d/productos/imagen';
 const result=applyDatabaseAction(data,'create-product',{
  code:'NUEVO-01',name:'Esfera navideña',price:1500,hours:0.5,
  colors:[{color:'Blanco',grams:7}],imageUrl,imagePublicId
 });
 const saved=data.state.products.find(p=>p.row===result.row);
 assert.equal(saved.imageUrl,imageUrl);
 assert.equal(saved.imagePublicId,imagePublicId);
});

test('Editar conserva códigos históricos con mayúsculas/minúsculas originales',()=>{
 const list=[{code:'Esfera Reno #1',active:true}];
 const plan=planProductImageUpload(list,{
  productCode:'Esfera Reno #1',attachToProduct:true
 });
 assert.deepEqual(plan,{code:'Esfera Reno #1',attachToProduct:true});
 assert.deepEqual(planProductImageUpload(list,{
  productCode:'ESFERA RENO #1',attachToProduct:true
 }),{code:'Esfera Reno #1',attachToProduct:true});
});

test('Un SKU existente se valida antes de subir; no permite un código equivocado',()=>{
 const products=[{code:'EXISTENTE-001',active:true},{code:'INACTIVO-01',archivedAt:'2026-11-04T12:00:00Z'}];
 assert.throws(()=>planProductImageUpload(products,{
  productCode:'DESCONOCIDO-01',attachToProduct:true
 }),/Producto no encontrado/);
 assert.throws(()=>planProductImageUpload(products,{
  productCode:'INACTIVO-01',attachToProduct:true
 }),/Producto no encontrado/);
 assert.throws(()=>planProductImageUpload(products,{
  productCode:'EXISTENTE-001',attachToProduct:false
 }),/ya existe/);
});

test('Una imagen para un producto guardado mantiene la asociación normal',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 const saved=data.state.products[0];
 const plan=planProductImageUpload(data.state.products,{
  productCode:saved.code,attachToProduct:true
 });
 const imageUrl='https://res.cloudinary.com/test/image/upload/existente.jpg';
 applyDatabaseAction(data,'upload-image',{code:plan.code,imageUrl,imagePublicId:'folder/existente'});
 assert.equal(data.state.products[0].imageUrl,imageUrl);
 assert.equal(data.state.products[0].imagePublicId,'folder/existente');
});

test('No acepta código vacío ni SKU de producto nuevo mal formado',()=>{
 const products=[];
 assert.throws(()=>planProductImageUpload(products,{productCode:'',attachToProduct:false}),/Primero ingresa/);
 assert.throws(()=>planProductImageUpload(products,{productCode:'Nombre con espacios',attachToProduct:false}),/solo admite letras/);
});

test('Móvil con versión antigua puede subir foto al código Fantasma sin indicador de edición',()=>{
 const products=[{row:14,code:'Fantasma',name:'fidget fantasma',active:true}];
 const result=planProductImageUpload(products,{productCode:'FANTASMA'});
 assert.deepEqual(result,{code:'Fantasma',attachToProduct:true});
});

test('Una actualización identifica el producto por su fila y no crea otro registro',()=>{
 const products=[{row:14,code:'Fantasma',active:true}];
 assert.deepEqual(planProductImageUpload(products,{
  productCode:'Fantasma',productRow:14,attachToProduct:true
 }),{code:'Fantasma',attachToProduct:true});
 assert.throws(()=>planProductImageUpload(products,{
  productCode:'OTRO-CODIGO',productRow:14,attachToProduct:true
 }),/no corresponde al producto/);
});

test('No confunde producto nuevo duplicado con una edición si se indica explicitamente',()=>{
 const products=[{row:14,code:'Fantasma',active:true}];
 assert.throws(()=>planProductImageUpload(products,{
  productCode:'FANTASMA',attachToProduct:false
 }),/ya existe/);
});
