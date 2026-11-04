import test from 'node:test';
import assert from 'node:assert/strict';
import {compactCatalog,productDetail} from '../public/catalog.js';
import {withVariants} from '../server/variants.js';

test('Catálogo y ficha muestran los costos en CLP por producto y variante',()=>{
 const products=[
  {code:'ESFERA',name:'Esfera Navidad',unitCost:1200,price:3000,grams:82,colors:[{color:'Blanco',grams:82}]},
  {code:'ESFERA-V01',baseCode:'ESFERA',isVariant:true,variantLabel:'Blanco + Dorado',name:'Esfera Navidad Dorada',
   unitCost:1500,price:3500,grams:82,colors:[{color:'Blanco',grams:78},{color:'Dorado',grams:4}]}
 ];
 const state={products,catalogCategories:['Navidad']};
 const h={pageHead:()=>'',icon:()=>'',esc:String,clp:n=>'$'+n,amount:String,favorites:[]};
 const compact=compactCatalog(state,h);
 const detail=productDetail(state,'ESFERA',h);
 assert.ok(compact.includes('Costo $1200'));
 assert.ok(detail.includes('Costo fabricación'));
 assert.ok(detail.includes('Costo CLP'));
 assert.ok(detail.includes('$1500'),'variante con costo diferente');
 assert.ok(detail.includes('$1200'),'producto principal con costo original');
 assert.ok(detail.includes('no incluyen empaques'),'explicar alcance del costo');
});
test('Las variantes conservan su propio costo unitario calculado por Google Sheets',()=>{
 const state={products:[
  {code:'ESFERA',name:'Esfera Navidad',unitCost:1200,price:3000,colors:[{color:'Blanco',grams:82}]},
  {code:'ESFERA-V01',name:'Esfera Navidad Dorada',unitCost:1500,price:3500,colors:[{color:'Blanco',grams:78},{color:'Dorado',grams:4}]}
 ],sales:[],features:{}};
 const result=withVariants(state,{enabled:true,entries:[{code:'ESFERA-V01',baseCode:'ESFERA',label:'Blanco + dorado',mode:'FIJA',active:true}]});
 assert.equal(result.products[0].unitCost,1200);
 assert.equal(result.products[1].unitCost,1500);
 assert.equal(result.products[1].baseCode,'ESFERA');
});