import test from 'node:test';
import assert from 'node:assert/strict';
import {clientIp} from '../server/client-ip.js';
import {monthKeyOf,monthKeyOfIndex} from '../server/months.js';

const req=(forwarded,remote='10.0.0.1')=>({socket:{remoteAddress:remote},headers:forwarded===undefined?{}:{'x-forwarded-for':forwarded}});

test('sin proxy de confianza se usa la IP directa y se ignora X-Forwarded-For', () => {
  assert.equal(clientIp(req('1.2.3.4'),0),'10.0.0.1');
});
test('con un proxy se toma la IP que agregó el proxy, no la que escribió el cliente', () => {
  assert.equal(clientIp(req('203.0.113.9'),1),'203.0.113.9');
  assert.equal(clientIp(req('6.6.6.6, 203.0.113.9'),1),'203.0.113.9');
});
test('con dos proxies se salta el último salto', () => {
  assert.equal(clientIp(req('6.6.6.6, 203.0.113.9, 172.16.0.5'),2),'203.0.113.9');
});
test('sin cabecera se vuelve a la IP directa', () => {
  assert.equal(clientIp(req(undefined),1),'10.0.0.1');
});
test('visitantes distintos detrás del mismo proxy tienen contadores distintos', () => {
  assert.notEqual(clientIp(req('203.0.113.9'),1),clientIp(req('198.51.100.7'),1));
});
test('los 12 meses originales conservan su clave (nov 2026 = índice 0)', () => {
  assert.equal(monthKeyOfIndex(0),'2026-11');
  assert.equal(monthKeyOfIndex(2),'2027-01');
  assert.equal(monthKeyOfIndex(11),'2027-10');
});
test('monthId tiene prioridad sobre el índice (mes creado fuera de orden)', () => {
  assert.equal(monthKeyOf({monthId:'2027-03',index:0}),'2027-03');
  assert.equal(monthKeyOf({monthId:'2027-03',index:12}),'2027-03');
  assert.equal(monthKeyOf({monthId:'2028-01',index:14}),'2028-01');
});
test('un mes sin monthId usa el índice y uno inválido devuelve vacío', () => {
  assert.equal(monthKeyOf({index:3}),'2027-02');
  assert.equal(monthKeyOf({}),'');
  assert.equal(monthKeyOf(null),'');
});
