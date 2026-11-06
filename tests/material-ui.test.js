import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filamentSpool} from '../public/filament-spool.js';
import {NAV} from '../public/navigation.js';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');

test('Carrete de filamento representa el color registrado sin usar archivos externos',()=>{
 const yellow=filamentSpool('Amarillo','#ffd34c',x=>x);
 const white=filamentSpool('Blanco','#f4f5f2',x=>x);
 assert.match(yellow,/class="filament-spool photo-spool"/);
 assert.match(yellow,/--filament-color:#ffd34c/);
 assert.match(yellow,/Carrete de filamento Amarillo/);
 assert.match(white,/--filament-color:#f4f5f2/);
 assert.match(white,/<image href="\/assets\/filament\/spool-photo.webp"/);
 assert.doesNotMatch(filamentSpool('<img>','#bad',x=>String(x).replaceAll('<','&lt;')),/<img>/);
});

test('Formulario envía kind y el inventario distingue insumos de empaques',()=>{
 assert.match(app,/else if\(k==='packaging-item'\).*kind:val\('kind'\)/);
 assert.match(app,/items\.filter\(x=>\(x\.kind\|\|'empaque'\)===materialType\)/);
 assert.match(app,/data-action="reclassify-material"/);
 assert.match(app,/filamentSpool\(i\.color,swatch\(i\.color\),esc,\{finish:i\.finish\|\|'normal'\}\)/);
});

test('Navegación mantiene la ruta estable y muestra Insumos y empaques',()=>{
 assert.deepEqual(NAV.find(x=>x[0]==='empaques'),['empaques','Insumos y empaques','gift']);
});
