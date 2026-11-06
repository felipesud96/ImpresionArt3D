import test from 'node:test';
import assert from 'node:assert/strict';
import {filamentSpool} from '../public/filament-spool.js';
import {filamentToneMarkup} from '../public/filament-color-ui.js';

test('Carrete 3D realista conserva color dinámico y su accesibilidad',()=>{
 const html=filamentSpool('PLA Seda Azul petróleo','#187c91');
 assert.match(html,/role="img"/);
 assert.match(html,/Carrete de filamento PLA Seda Azul petróleo/);
 assert.match(html,/--filament-color:#187c91/);
 assert.match(html,/radialGradient/);
 assert.match(html,/linearGradient/);
 assert.match(html,/bobinado|flanco/i.test(html)?/bobinado|flanco/i:/M53 /);
 assert.equal((html.match(/M53 /g)||[]).length,42);
 assert.equal((html.match(/transform="rotate\(/g)||[]).length,5);
 assert.doesNotMatch(html,/https?:\/\//);
});
test('Cada carrete define identificadores únicos para evitar mezclar degradados',()=>{
 const one=filamentSpool('Blanco','#f4f5f2');
 const two=filamentSpool('Rojo','#ed5860');
 const a=one.match(/id="(pive-spool-\d+)-coil"/);
 const b=two.match(/id="(pive-spool-\d+)-coil"/);
 assert.ok(a&&b);
 assert.notEqual(a[1],b[1]);
 assert.ok(one.includes('url(#'+a[1]+'-face)'));
 assert.ok(two.includes('url(#'+b[1]+'-face)'));
});
test('Carrete valida hexadecimal y escapa etiquetas de texto con la función provista',()=>{
 const escaped=filamentSpool('<img src=x>','#abcdef',v=>String(v).replaceAll('<','&lt;').replaceAll('>','&gt;'));
 assert.match(escaped,/&lt;img src=x&gt;/);
 assert.doesNotMatch(escaped,/<img src=x>/);
 assert.match(filamentSpool('Color raro','invalid'),/--filament-color:#a7b5c2/);
});
test('La vista previa de nuevo filamento sigue usando el mismo carrete',()=>{
 const html=filamentToneMarkup({name:'Dorado',colorHex:'#d9b35e',esc:x=>x});
 assert.match(html,/class="filament-spool"/);
 assert.match(html,/--filament-color:#d9b35e/);
});
