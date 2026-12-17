import test from 'node:test';
import assert from 'node:assert/strict';
import {createImportedState,projectDatabaseState,applyDatabaseAction} from '../server/postgres-state.js';
import {makeDemoStore} from '../server/demo.js';
import {installmentPlan,addMonthsIso,describeInstallments} from '../public/installments.js';

const setup=()=>createImportedState(makeDemoStore().snapshot());
const month=(data,key)=>data.state.months.find(m=>m.monthId===key||m.key===key);
const sumPlan=plan=>plan.reduce((a,p)=>a+p.amount,0);

test('Plan de 3 cuotas: suma exacta, un mes por cuota y el resto en la última', () => {
  const plan=installmentPlan({total:100000,quotas:3,firstQuota:'2026-12-15'});
  assert.deepEqual(plan.map(p=>p.month),['2026-12','2027-01','2027-02']);
  assert.deepEqual(plan.map(p=>p.amount),[33333,33333,33334]);
  assert.equal(sumPlan(plan),100000);
});
test('El recargo se reparte dentro de las cuotas', () => {
  const plan=installmentPlan({total:90000,surcharge:9000,quotas:3,firstQuota:'2026-12-01'});
  assert.equal(sumPlan(plan),99000);assert.equal(plan[0].amount,33000);
});
test('Al contado (0 o 1 cuota) no genera plan', () => {
  assert.deepEqual(installmentPlan({total:5000,quotas:0,date:'2026-12-01'}),[]);
  assert.deepEqual(installmentPlan({total:5000,quotas:1,date:'2026-12-01'}),[]);
});
test('Fin de mes: 31 de enero + 1 mes cae en el último día de febrero', () => {
  assert.equal(addMonthsIso('2027-01-31',1),'2027-02-28');
  assert.equal(addMonthsIso('2028-01-31',1),'2028-02-29');
  assert.equal(addMonthsIso('2026-11-30',3),'2027-02-28');
});
test('Cuotas inválidas se rechazan', () => {
  assert.throws(()=>installmentPlan({total:1000,quotas:2.5,date:'2026-12-01'}),/entero/);
  assert.throws(()=>installmentPlan({total:1000,quotas:999,date:'2026-12-01'}),/entero/);
  assert.throws(()=>installmentPlan({total:1000,quotas:3}),/primera cuota/);
});
test('La descripción resume monto y período', () => {
  assert.equal(describeInstallments(installmentPlan({total:90000,quotas:3,firstQuota:'2026-12-01'}),n=>'$'+n),'3 cuotas de $30000 · de dic 2026 a feb 2027.');
  assert.equal(describeInstallments([]),'Pago al contado.');
});

test('Equipo en 3 cuotas con «contar como gasto»: cada mes recibe su cuota en gastos y obligaciones', () => {
  const data=setup();
  const before={dic:month(data,'dic 2026'),ene:month(data,'ene 2027'),feb:month(data,'feb 2027')};
  const snap=k=>({exp:before[k].expenses,liab:before[k].liabilities,profit:before[k].profit});
  const base={dic:snap('dic'),ene:snap('ene'),feb:snap('feb')};
  applyDatabaseAction(data,'create-purchase',{category:'Equipo',supplier:'Tienda',description:'Secador de filamento',rolls:1,total:90000,date:'2026-12-02',quotas:3,firstQuota:'2026-12-15',quotaExpense:true});
  for(const [k,key] of [['dic','dic 2026'],['ene','ene 2027'],['feb','feb 2027']]){
    const m=month(data,key);
    assert.equal(m.expenses-base[k].exp,30000,key+' gastos');
    assert.equal(m.liabilities-base[k].liab,30000,key+' obligaciones');
    assert.equal(base[k].profit-m.profit,30000,key+' ganancia');
  }
  assert.equal(data.state.extras.expenses.length,3);
  assert.match(data.state.extras.expenses[0].data.note,/Cuota 1\/3 · Secador de filamento/);
  const purchase=data.state.purchases[0];
  assert.equal(purchase.quotas,3);assert.equal(purchase.quotaBalance,90000);
});
test('Filamento en cuotas NO se cuenta como gasto (ya está en el costo del producto) pero sí como obligación', () => {
  const data=setup();
  const expensesBefore=data.state.months.map(m=>m.expenses);
  const profitBefore=data.state.months.map(m=>m.profit);
  const liabBefore=month(data,'dic 2026').liabilities;
  applyDatabaseAction(data,'create-purchase',{category:'Filamento',color:'Rojo',rolls:3,gramsPerRoll:1000,total:60000,received:true,date:'2026-12-02',quotas:3,firstQuota:'2026-12-15',quotaExpense:true});
  assert.deepEqual(data.state.months.slice(0,expensesBefore.length).map(m=>m.expenses),expensesBefore);
  assert.deepEqual(data.state.months.slice(0,profitBefore.length).map(m=>m.profit),profitBefore);
  assert.equal(month(data,'dic 2026').liabilities-liabBefore,20000);
  assert.equal(data.state.extras.expenses.length,0);
});
test('Sin marcar «contar como gasto» solo se registra la obligación', () => {
  const data=setup();const exp=month(data,'dic 2026').expenses;
  applyDatabaseAction(data,'create-purchase',{category:'Herramientas',supplier:'X',description:'Pinzas',rolls:1,total:30000,date:'2026-12-02',quotas:2,firstQuota:'2026-12-15'});
  assert.equal(month(data,'dic 2026').expenses,exp);
  assert.equal(data.state.extras.expenses.length,0);
});
test('Compra al contado no cambia gastos ni obligaciones', () => {
  const data=setup();const snapshot=JSON.stringify(data.state.months);
  applyDatabaseAction(data,'create-purchase',{category:'Otros',supplier:'X',description:'Cinta',rolls:1,total:5000,date:'2026-12-02',quotas:0,quotaExpense:true});
  assert.equal(JSON.stringify(data.state.months),snapshot);
});
test('Cuotas pagadas calculan el saldo sobre total + recargo', () => {
  const data=setup();
  const {row}=applyDatabaseAction(data,'create-purchase',{category:'Equipo',supplier:'X',description:'Mesa',rolls:1,total:90000,surcharge:9000,date:'2026-12-02',quotas:3,firstQuota:'2026-12-15'});
  assert.equal(data.state.purchases[0].quotaBalance,99000);
  applyDatabaseAction(data,'patch-purchase',{row,paidQuotas:1});
  assert.equal(data.state.purchases[0].quotaBalance,66000);
});
test('Cuota que cae después de oct 2027 crea su mes sin alterar los 12 originales', () => {
  const data=setup();const n=data.state.months.length;
  applyDatabaseAction(data,'create-purchase',{category:'Equipo',supplier:'X',description:'Router',rolls:1,total:60000,date:'2027-09-02',quotas:3,firstQuota:'2027-09-15',quotaExpense:true});
  assert.equal(data.state.months.length,n+1);
  assert.equal(data.state.months.at(-1).monthId,'2027-11');
  assert.equal(projectDatabaseState(data).months.length,n+1);
});
