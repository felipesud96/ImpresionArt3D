import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixedSuppliesMarkup,fixedSupplySeed,readFixedSupplies} from '../public/fixed-material-ui.js';

const get=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const app=get('app.js'),css=get('warm-theme.css');

test('El empaque no se mezcla con los insumos y puede crearse sin cerrar el producto',()=>{
 const selection=app.slice(app.indexOf("field('Empaque por unidad','packCode'"),app.indexOf("numberField('Unidades de empaque por producto'"));
 assert.ok(selection.includes("packagingChoices(state.packaging?.items||[])"));
 assert.ok(!selection.includes("['empaque','insumo'].includes(x.kind)"));
 assert.match(app,/createPackagingMaterial/);
 assert.match(app,/inlineMaterialCreator/);
 assert.match(app,/bindProductMaterialCreator/);
});

test('El editor de insumos ocupa las dos columnas de la sección, sin desbordar',()=>{
 assert.match(css,/\.product-editor-modal \.product-section-fields > #fixedMaterialEditor\s*\{[^}]*grid-column:1 \/ -1;/s);
 assert.match(css,/\.product-editor-modal \.fixed-material-row\s*\{[^}]*grid-template-columns:minmax\(0,1\.8fr\) minmax\(0,\.9fr\) auto;/s);
 assert.match(css,/@media \(max-width:740px\)/);
 assert.match(css,/@media \(max-width:440px\)/);
 assert.match(css,/\.product-editor-modal \.fixed-material-row > \.field select,/);
});
test('El formulario conserva y presenta en filas los insumos fijos anteriores',()=>{
 const items=[{code:'P1',kind:'insumo',name:'Clicker',unitCost:100,active:true},
 {code:'B1',kind:'empaque',name:'Bolsa celofán',unitCost:80,active:true}];
 const old={defaultPackaging:{code:'P1',quantityPerUnit:2}};
 assert.deepEqual(fixedSupplySeed(old,items),[{code:'P1',quantityPerUnit:2}]);
 const html=fixedSuppliesMarkup(old,items);
 assert.match(html,/fixed-material-editor full/);
 assert.match(html,/data-fixed-material-row/);
 assert.match(html,/Clicker/);
 assert.match(html,/\+ Agregar insumo/);
 assert.match(html,/Costo de insumos fijos por producto/);
});
test('Editar el formulario no obliga a reemplazar el empaque',()=>{
 assert.match(app,/pair\.append\(find\('packCode'\),find\('packQty'\)\)/);
 assert.match(app,/packageFields,grid\.querySelector\('#fixedMaterialEditor'\)/);
 assert.match(app,/fixedSupplies:readFixedSupplies\(f\),optionalSupply/);
});
