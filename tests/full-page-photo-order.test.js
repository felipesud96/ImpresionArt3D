import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {optionalSupplyFor} from '../public/optional-supply.js';

const source=path=>readFileSync(new URL('../public/'+path,import.meta.url),'utf8');
test('El pedido y la cotización ocupan todo el ancho y alto de la pantalla',()=>{
 const code=source('app.js'),css=source('styles.css');
 assert.match(code,/const wholePage=\['order-multi','order-edit','quote'\]\.includes\(kind\)/);
 assert.match(code,/order-workspace-page/);
 assert.match(code,/workspace-back/);
 assert.match(css,/\.modal-overlay\.order-workspace-page\s*\{/);
 assert.match(css,/height:100dvh/);
 assert.match(css,/\.modal-overlay\.order-workspace-page>\.modal-panel\s*\{/);
 assert.match(css,/width:100%/);
 assert.match(css,/max-width:100%/);
 assert.match(css,/border-radius:0/);
});
test('La foto está antes de los colores y no se esconde silenciosamente al faltar configuración',()=>{
 const code=source('order-lines.js');
 const start=code.indexOf('function createLine(');
 const block=code.slice(start,code.indexOf('mount.append(row)',start));
 const price=block.indexOf('multi-order-reference');
 const photo=block.indexOf('order-optional-supply');
 const colors=block.indexOf('multi-order-color-section');
 assert.ok(price>=0&&photo>price&&colors>photo);
 assert.match(code,/const candidate=photoVisibility\(p\)/);
 assert.match(code,/section\.hidden=!candidate/);
 assert.match(code,/Primero configura la foto en el Catálogo/);
 assert.match(code,/data-configure-photo/);
 assert.match(code,/onConfigurePhoto/);
 assert.match(code,/yesChoice\.disabled=!opt/);
});
test('Los portafotos son reconocidos aunque todavía no tengan extra configurado',()=>{
 const src=source('order-lines.js');
 assert.match(src,/porta\[ -\]\?foto/);
 assert.match(src,/marco\[ -\]\?foto/);
 assert.equal(optionalSupplyFor({code:'PR',name:'Porta Foto Regalo'},[]),null);
});
test('No se inventa un precio ni se descuenta papel cuando no hay extra configurado',()=>{
 const src=source('order-lines.js');
 assert.match(src,/if\(!opt\)return \{units:0,surcharge:0,cost:0,valid:true\}/);
 assert.match(src,/row\.querySelector\('\[data-role=photo-choice\]\[value=no\]'\)\.checked=true/);
 assert.match(src,/const option=state\?optionalSupplyFor\(product,state\.products\):null/);
});
test('Volver a editar el producto advierte que no se guardaron los cambios del pedido',()=>{
 const src=source('app.js');
 assert.match(src,/Los cambios que aún no hayas guardado en este pedido se perderán/);
 assert.match(src,/openModal\('product-edit',\{row:Number\(product\.row\)\}\)/);
});
