import test from 'node:test';
import assert from 'node:assert/strict';
import {compactCatalog,productDetail,estimatedUnitGain} from '../public/catalog.js';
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
 assert.match(detail,/empaques/i,'el costo aclara qué gastos faltan');
 assert.match(detail,/No es utilidad neta/i,'ganancia estimada no se presenta como neta');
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
test('Ganancia unitaria estimada en tarjetas, fichas y variantes',()=>{
 const p={code:'ESF',name:'Esfera',price:5000,unitCost:1500,colors:[],grams:20};
 const v={code:'ESF-V01',name:'Esfera Dorada',baseCode:'ESF',isVariant:true,variantLabel:'Dorada',price:6500,unitCost:2200,colors:[],grams:20};
 const h={pageHead:()=>'',icon:()=>'',esc:String,clp:n=>'$'+n,amount:String,favorites:[]};
 const state={products:[p,v],catalogCategories:[]};
 assert.equal(estimatedUnitGain(p),3500);
 assert.equal(estimatedUnitGain(v),4300);
 assert.equal(estimatedUnitGain({price:3000,unitCost:0}),null);
 assert.equal(estimatedUnitGain({price:1000,unitCost:1200}),-200);
 assert.ok(compactCatalog(state,h).includes('Ganancia est. $3500'));
 const detail=productDetail(state,'ESF',h);
 assert.ok(detail.includes('Ganancia estimada: <strong>$3500'));
 assert.ok(detail.includes('Ganancia estimada <strong>$4300'));
 assert.ok(detail.includes('No es utilidad neta'));
});
