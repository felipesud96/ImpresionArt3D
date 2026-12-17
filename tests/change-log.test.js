import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {describeChange,changeLogFor} from '../server/change-log.js';

test('cada acción relevante deja una línea breve en el historial, sin datos del cliente',()=>{
  const data=createImportedState(makeDemoStore().snapshot());
  const order=data.state.sales[0];
  applyDatabaseAction(data,'patch-order',{row:order.row,status:'Por entregar'});
  applyDatabaseAction(data,'patch-order',{row:order.row,payment:'Pagado'});
  const log=changeLogFor(data,{entity:'order',ref:order.row});
  assert.equal(log.length,2);assert.match(log[1].detail,/Por entregar/);assert.match(log[0].detail,/Pagado/);
  assert.ok(!JSON.stringify(log).includes(order.client||'\u0000x'));
  assert.equal(projectDatabaseState(data).changeLog.length,2);
});
test('el historial se acota y las acciones de lectura no se registran',()=>{
  assert.equal(describeChange('save-quote-draft',{}),null);
  const data=createImportedState(makeDemoStore().snapshot());
  const row=data.state.sales[0].row;
  for(let i=0;i<1100;i++)applyDatabaseAction(data,'patch-order',{row,payment:i%2?'Pagado':'Pendiente'});
  assert.equal(data.changeLog.length,1000);
});
