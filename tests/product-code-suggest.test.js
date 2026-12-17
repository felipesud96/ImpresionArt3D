import test from 'node:test';
import assert from 'node:assert/strict';
import {productCodeFromName} from '../public/product-code-suggest.js';
import {validateProductCode} from '../server/product-code.js';

test('Quita tildes y espacios: «Esfera navideña» → ESFERA-NAVIDENA', () => {
  assert.equal(productCodeFromName('Esfera navideña'),'ESFERA-NAVIDENA');
  assert.equal(productCodeFromName('  Llavero 3 colores!! '),'LLAVERO-3-COLORES');
});
test('Evita códigos repetidos sin distinguir mayúsculas', () => {
  assert.equal(productCodeFromName('Esfera',['esfera']),'ESFERA-2');
  assert.equal(productCodeFromName('Esfera',['ESFERA','ESFERA-2']),'ESFERA-3');
});
test('Nombres vacíos o demasiado cortos no proponen nada', () => {
  assert.equal(productCodeFromName(''),'');
  assert.equal(productCodeFromName('!'),'');
  assert.equal(productCodeFromName('A'),'');
});
test('Nombres largos se recortan y el código sigue siendo válido para el servidor', () => {
  const code=productCodeFromName('Figura decorativa articulada de dragón con alas extendidas y base',[]);
  assert.ok(code.length<=42&&!code.endsWith('-'));
  assert.equal(validateProductCode(code,[]),code);
  assert.equal(validateProductCode(productCodeFromName('Esfera',['ESFERA']),[{code:'ESFERA'}]),'ESFERA-2');
});
