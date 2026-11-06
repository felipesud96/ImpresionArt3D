import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filamentSpool} from '../public/filament-spool.js';
import {filamentToneMarkup} from '../public/filament-color-ui.js';

test('Usa fotografía real, no un carrete dibujado en SVG',()=>{
 const image=readFileSync(new URL('../public/assets/filament/spool-photo.webp',import.meta.url));
 assert.equal(image.subarray(0,4).toString(),'RIFF');
 assert.equal(image.subarray(8,12).toString(),'WEBP');
 assert.ok(image.length>3000);
 const html=filamentSpool('PLA seda Azul petróleo','#187c91');
 assert.match(html,/role="img"/);
 assert.match(html,/Carrete de filamento PLA seda Azul petróleo/);
 assert.match(html,/--filament-color:#187c91/);
 assert.match(html,/<image href="\/assets\/filament\/spool-photo.webp"/);
 assert.match(html,/feColorMatrix type="matrix"/);
 assert.doesNotMatch(html,/<ellipse|<path /);
});

test('El tono cambia sin reemplazar la imagen del carrete negro',()=>{
 const turquoise=filamentSpool('Turquesa','#00cad4');
 const yellow=filamentSpool('Amarillo','#ffd34c');
 const black=filamentSpool('Negro','#252a31');
 const yellowMatrix=yellow.match(/values="([^"]+)"/)?.[1];
 const turquoiseMatrix=turquoise.match(/values="([^"]+)"/)?.[1];
 assert.ok(yellowMatrix&&turquoiseMatrix);
 assert.notEqual(yellowMatrix,turquoiseMatrix);
 assert.ok(yellow.includes('/assets/filament/spool-photo.webp'));
 assert.ok(black.includes('/assets/filament/spool-photo.webp'));
 assert.notEqual(yellow.match(/id="(photo-spool-\d+-tint)"/)?.[1],
   turquoise.match(/id="(photo-spool-\d+-tint)"/)?.[1]);
 assert.equal(yellowMatrix.trim().split(/\s+/).length,20);
});

test('Escape de nombres, color inválido y vista previa de compra',()=>{
 const html=filamentSpool('<img src=x>','#abcdef',x=>String(x).replaceAll('<','&lt;').replaceAll('>','&gt;'));
 assert.match(html,/&lt;img src=x&gt;/);
 assert.doesNotMatch(html,/<img src=x>/);
 assert.match(filamentSpool('Desconocido','mal'),/--filament-color:#a7b5c2/);
 const preview=filamentToneMarkup({name:'Dorado',colorHex:'#d9b35e',esc:x=>x});
 assert.match(preview,/class="filament-spool photo-spool"/);
 assert.match(preview,/--filament-color:#d9b35e/);
});
