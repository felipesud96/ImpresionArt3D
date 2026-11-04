import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProductCode} from '../server/product-code.js';

test('Permite editar un producto antiguo con código que hoy no pasa validación',()=>{
 const products=[{code:'Esfera Reno #1'}];
 assert.equal(validateProductCode('Esfera Reno #1',products,'Esfera Reno #1'),'Esfera Reno #1');
 assert.equal(validateProductCode('esfera reno #1',products,'Esfera Reno #1'),'Esfera Reno #1');
});
test('Impide cambiar el código de un producto existente y no genera un SKU nuevo',()=>{
 assert.throws(()=>validateProductCode('ESFERA-RENO-01',[{code:'Esfera Reno #1'}],'Esfera Reno #1'),/No se puede cambiar/);
});
test('Los códigos nuevos siguen siendo válidos, únicos y estables',()=>{
 assert.equal(validateProductCode('esfera-reno-01',[]),'ESFERA-RENO-01');
 assert.throws(()=>validateProductCode('Esfera Reno #1',[]),/El código solo admite/);
 assert.throws(()=>validateProductCode('ESFERA-RENO-01',[{code:'esfera-reno-01'}]),/ya existe/);
});
