import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRush,rushFee,deliveryOptions,addDaysIso,DEFAULT_RUSH} from '../public/rush-pricing.js';
const [,semana,express]=DEFAULT_RUSH.tiers;
test('recargo: base hasta 2 h y luego por hora extra',()=>{
  assert.equal(rushFee(semana,1),1000);assert.equal(rushFee(semana,2),1000);assert.equal(rushFee(semana,4),2000);
  assert.equal(rushFee(express,2),2000);assert.equal(rushFee(express,5),5000);assert.equal(rushFee(DEFAULT_RUSH.tiers[0],9),0);
});
test('opciones: con la cola larga se ofrecen las tres',()=>{
  const o=deliveryOptions({today:'2026-12-17',ownHours:1.5,normalDays:12});
  assert.deepEqual(o.map(x=>[x.id,x.fee,x.date]),[['normal',0,'2026-12-29'],['semana',1000,'2026-12-24'],['express',2000,'2026-12-20']]);
});
test('si la entrega normal ya es más rápida no se ofrece la urgencia',()=>{
  assert.deepEqual(deliveryOptions({today:'2026-12-17',ownHours:1,normalDays:5}).map(x=>x.id),['normal','express']);
  assert.deepEqual(deliveryOptions({today:'2026-12-17',ownHours:1,normalDays:2}).map(x=>x.id),['normal']);
});
test('si las horas no caben antes de la fecha, esa urgencia no se ofrece',()=>{
  const ids=deliveryOptions({today:'2026-12-17',ownHours:25,normalDays:30}).map(x=>x.id);
  assert.deepEqual(ids,['normal','semana']);              // 3 días = 20 h disponibles < 25 h
});
test('normalizeRush valida y respeta valores propios',()=>{
  const r=normalizeRush({hoursPerDay:8,tiers:[{id:'express',days:2,base:3000,includedHours:1,perExtraHour:1500}]});
  assert.equal(r.hoursPerDay,8);assert.equal(r.tiers.find(t=>t.id==='express').base,3000);
  assert.equal(r.tiers.find(t=>t.id==='semana').base,1000);
  assert.throws(()=>normalizeRush({hoursPerDay:0}),/horas/);
  assert.throws(()=>normalizeRush({tiers:[{id:'express',days:2,base:-5,perExtraHour:1}]}),/recargo/);
  assert.equal(addDaysIso('2026-12-30',3),'2027-01-02');
});
