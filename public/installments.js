// Plan de cuotas de una compra. Código puro (sin DOM ni servidor) para que lo usen
// el formulario (vista previa) y el backend (estado de resultado) con exactamente la misma regla.
const ISO=/^\d{4}-\d{2}-\d{2}$/;
const MAX_QUOTAS=120;
const peso=x=>Math.round(Number(x)||0);

// Suma meses a una fecha ISO sin saltarse el fin de mes (31 ene + 1 mes = 28/29 feb).
export function addMonthsIso(iso,months){
  const [y,m,d]=iso.split('-').map(Number);
  const target=new Date(Date.UTC(y,m-1+months,1));
  const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
  const day=Math.min(d,last);
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}

// Devuelve [] si la compra es al contado (0 o 1 cuota). Si no, una cuota por mes desde `firstQuota`.
// El recargo se suma al total y el resto de la división va en la última cuota, así la suma es exacta.
export function installmentPlan({total,surcharge=0,quotas=0,firstQuota='',date=''}={}){
  const count=Number(quotas)||0;
  if(!Number.isInteger(count)||count<0||count>MAX_QUOTAS)throw new Error('El número de cuotas debe ser un entero entre 0 y '+MAX_QUOTAS+'.');
  if(count<2)return [];
  const owed=peso((Number(total)||0)+(Number(surcharge)||0));
  if(owed<=0)throw new Error('El importe a pagar en cuotas debe ser mayor que cero.');
  const start=ISO.test(String(firstQuota||''))?firstQuota:(ISO.test(String(date||''))?date:'');
  if(!start)throw new Error('Indica la fecha de la primera cuota.');
  const base=Math.floor(owed/count);
  return Array.from({length:count},(_,i)=>{
    const when=addMonthsIso(start,i);
    return {n:i+1,of:count,date:when,month:when.slice(0,7),amount:i===count-1?owed-base*(count-1):base};
  });
}

export const MONTH_NAMES=['ene','feb','mar','abr','may','jun','jul','ago','sept','oct','nov','dic'];
export function describeInstallments(plan,formatMoney=n=>'$'+n.toLocaleString('es-CL')){
  if(!plan.length)return 'Pago al contado.';
  const first=plan[0],last=plan[plan.length-1];
  const label=p=>`${MONTH_NAMES[Number(p.month.slice(5))-1]} ${p.month.slice(0,4)}`;
  const same=plan.every(p=>p.amount===first.amount);
  const amount=same?`${plan.length} cuotas de ${formatMoney(first.amount)}`
   :`${plan.length-1} cuotas de ${formatMoney(first.amount)} y una última de ${formatMoney(last.amount)}`;
  return `${amount} · de ${label(first)} a ${label(last)}.`;
}
