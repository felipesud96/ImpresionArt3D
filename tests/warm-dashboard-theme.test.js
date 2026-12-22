import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const get=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const theme=get('warm-theme.css');
const document=get('index.html');
const worker=get('sw.js');

test('Tema cálido cargado después de los estilos originales en todas las pantallas',()=>{
 const base=document.indexOf('/styles.css?v=29');
 const warm=document.indexOf('/warm-theme.css?v=10');
 const app=document.indexOf('/app.js?v=45');
 const design=document.indexOf('/design-system.css?v=6');
 const phase2=document.indexOf('/phase2.css?v=3');
 const phase3=document.indexOf('/phase3.css?v=1');
 const calculator=document.indexOf('/cost-calculator.css?v=1');
 assert.ok(base>=0&&warm>base&&design>warm&&phase2>design&&phase3>phase2&&calculator>phase3&&app>calculator);
 assert.match(document,/name="theme-color" content="#382d2b"/);
});
test('Toda la interfaz usa tonos de la misma identidad de marca',()=>{
 for(const rule of [
  ':root{','.sidebar{','.topbar{','.card{','.button.primary{',
  '.module-subnav{','.tabs{','.data-table th{','.production-column{',
  '.client-card-top strong{','.task-entry strong{','.field input',
  '.modal-panel:not(','.mobile-nav{','.quick-fab{','.login-screen{'
 ])assert.ok(theme.includes(rule),'Falta estilizar '+rule);
 for(const color of ['#fffaf5','#fffdf9','#4b372b','#987253','#e8d9ca'])
  assert.ok(theme.includes(color),'Falta color de marca '+color);
});
test('Los estados de error y éxito mantienen colores reconocibles',()=>{
 for(const state of ['.pill.green{','.pill.red{','.pill.amber{','.pill.blue{','.form-error'])
  assert.ok(theme.includes(state),'Falta '+state);
 assert.match(theme,/\.pill\.green\{background:#e5f4e9;color:#20734d\}/);
 assert.match(theme,/\.pill\.red\{background:#fae8e5;color:#a64842\}/);
});
test('La caché de la aplicación instala el tema nuevo y elimina versiones viejas',()=>{
 assert.match(worker,/pive-shell-cost-calculator-v62/);
 assert.match(worker,/\/warm-theme\.css/);
 assert.match(worker,/\/design-system\.css/);
 assert.match(worker,/\/phase2\.css/);
 assert.match(worker,/\/phase3\.css/);
 assert.match(worker,/\/form-experience\.js/);
 assert.match(worker,/\/cost-policy\.js/);
 assert.match(worker,/\/cost-calculator\.js/);
 assert.match(worker,/\/cost-calculator-view\.js/);
 assert.match(worker,/\/cost-calculator\.css/);
 assert.match(worker,/caches\.delete\(k\)/);
});
test('Conserva los formularios de pedido a pantalla completa',()=>{
 const old=get('styles.css');
 assert.match(old,/\.modal-overlay\.order-workspace-page/);
 assert.match(old,/height:100dvh/);
 assert.doesNotMatch(theme,/\.order-workspace-page\s*>\s*\.modal-panel\s*\{/);
});
