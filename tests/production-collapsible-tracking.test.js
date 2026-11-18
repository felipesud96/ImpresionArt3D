import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {productionReviewStatus,productionReviewQueues} from '../public/phase2-operations.js';
import {productionTrackingMarkup} from '../public/phase2-views.js';
import {productionPage} from '../public/boards.js';

const ticket=(row,status='Por hacer',observations=[],extra={})=>({
 orderRow:row,status,product:'Portafoto',client:'Cliente',quantity:1,
 estimatedHours:1.5,estimatedGrams:20,estimatedCost:250,
 actualHours:observations.reduce((n,x)=>n+Number(x.actualHours||0),0),
 actualGrams:observations.reduce((n,x)=>n+Number(x.actualGrams||0),0),
 failedUnits:observations.reduce((n,x)=>n+Number(x.failedUnits||0),0),
 actualCost:null,observations,...extra
});
const confirmed={source:'slicer-confirmed',actualHours:1.5,actualGrams:20,
 estimatedHoursAtConfirmation:1.5,estimatedGramsAtConfirmation:20,failedUnits:0};
const manual={source:'manual',actualHours:1.5,actualGrams:20,failedUnits:0};
const helpers={esc:s=>String(s),clp:v=>'$'+v};

test('Confirmación según ficha desaparece de pendientes pero permanece consultable en historial',()=>{
 const a=ticket(7,'Impreso',[confirmed]);
 const b=ticket(8,'Por hacer',[]);
 const queues=productionReviewQueues([a,b]);
 assert.deepEqual(queues.pending.map(x=>x.orderRow),[8]);
 assert.deepEqual(queues.history.map(x=>x.orderRow),[7]);
 assert.equal(productionReviewStatus(a).completed,true);
 const state={dataBackend:'postgres',productionTracking:[a,b],sales:[]};
 const html=productionTrackingMarkup(state,helpers);
 assert.match(html,/data-production-tracking/);
 assert.doesNotMatch(html,/<details class="card panel-pad phase2-panel phase2-tracking" open/);
 assert.match(html,/1 pendiente/);
 const beforeHistory=html.split('class="phase2-tracking-history"')[0];
 assert.doesNotMatch(beforeHistory,/Pedido #2 · Portafoto/);
 assert.match(beforeHistory,/Pedido #3 · Portafoto/);
 assert.match(html,/Historial de fabricación · 1 pedido/);
 assert.match(html,/Pedido #2 · Portafoto/);
 assert.match(html,/✓ Registrado/);
});

test('Entrada manual que coincide con ficha y no tiene fallas también cierra seguimiento',()=>{
 const exact=ticket(10,'Imprimiendo',[manual]);
 const partial=ticket(11,'Imprimiendo',[{actualHours:.7,actualGrams:10,failedUnits:0}]);
 const failed=ticket(12,'Impreso',[{actualHours:1.5,actualGrams:20,failedUnits:1}]);
 const queues=productionReviewQueues([exact,partial,failed]);
 assert.deepEqual(queues.history.map(t=>t.orderRow),[10]);
 assert.deepEqual(queues.pending.map(t=>t.orderRow),[11,12]);
});

test('Una edición posterior del pedido anula la confirmación si cambió la estimación',()=>{
 const changed=ticket(13,'Impreso',[confirmed],{estimatedHours:2,estimatedGrams:25});
 const result=productionReviewStatus(changed);
 assert.equal(result.completed,false);
 assert.equal(result.stalePlan,true);
 assert.deepEqual(productionReviewQueues([changed]).pending.map(x=>x.orderRow),[13]);
 const html=productionTrackingMarkup({dataBackend:'postgres',productionTracking:[changed],sales:[]},helpers);
 assert.match(html,/Ficha modificada · revisar/);
 assert.doesNotMatch(html,/data-action="production-confirm-plan"/);
});

test('Entregados sin registro no saturan cola; los registros se conservan fuera del trabajo activo',()=>{
 const open=ticket(14,'Por entregar',[]);
 const delivered=ticket(15,'Entregado',[]);
 const previouslyRecorded=ticket(16,'Entregado',[{actualHours:1,actualGrams:17,failedUnits:0}]);
 const cancelled=ticket(17,'Cancelado',[confirmed]);
 const queues=productionReviewQueues([open,delivered,previouslyRecorded,cancelled]);
 assert.deepEqual(queues.pending.map(x=>x.orderRow),[14]);
 assert.deepEqual(queues.history.map(x=>x.orderRow),[16]);
});

test('Con cero pendientes mantiene un resumen compacto sin borrar el historial',()=>{
 const html=productionTrackingMarkup({
  dataBackend:'postgres',productionTracking:[ticket(23,'Impreso',[confirmed])],sales:[]
 },helpers);
 assert.match(html,/Todo al día/);
 assert.match(html,/No hay trabajos pendientes de seguimiento/);
 assert.match(html,/Historial de fabricación/);
 assert.doesNotMatch(html,/data-tracking-pending-list/);
});

test('El módulo inicia plegado, preserva estado cuando el usuario lo abre y la línea se dibuja primero',()=>{
 const view=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const board=readFileSync(new URL('../public/boards.js',import.meta.url),'utf8');
 assert.match(view,/let productionTrackingExpanded=false,productionHistoryExpanded=false/);
 assert.match(view,/data-production-tracking/);
 assert.match(view,/productionTrackingExpanded=tracker\.open/);
 assert.match(view,/productionHistoryExpanded=history\.open/);
 const line=board.indexOf('<div class="production-board"');
 const tracking=board.indexOf("h.productionTracking||''");
 const fleet=board.indexOf("h.fleetPanel||''");
 assert.ok(line>=0&&fleet>line&&tracking>fleet,'La línea debe estar antes de los paneles secundarios y seguimiento al final');
 const rendered=productionTrackingMarkup({dataBackend:'postgres',productionTracking:[],sales:[]},helpers,{open:true,historyOpen:true});
 assert.match(rendered,/data-production-tracking open/);
 assert.match(rendered,/Todo al día/);
});
