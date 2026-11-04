import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withVariants} from '../server/variants.js';

test('Catálogo muestra costo por unidad en CLP en cada producto y variante',()=>{
 const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.ok(source.includes('Costo de fabricación (CLP)'));
 assert.ok(source.includes('Costo CLP:'));
 assert.ok(source.includes('v.unitCost>0?clp(v.unitCost)'));
 assert.ok(source.includes('p.unitCost>0?clp(p.unitCost)'));
 assert.ok(source.includes('no es utilidad neta'));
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