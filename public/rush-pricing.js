// Plazos de entrega y recargos por urgencia. Sin dependencias: lo usan el servidor y los tests.
export const DEFAULT_RUSH={
  hoursPerDay:10,
  tiers:[
    {id:'normal',label:'Entrega normal',days:null,base:0,includedHours:0,perExtraHour:0},
    {id:'semana',label:'Entrega en 1 semana',days:7,base:1000,includedHours:2,perExtraHour:500},
    {id:'express',label:'Entrega en 3 días',days:3,base:2000,includedHours:2,perExtraHour:1000}
  ]
};
const int=(v,min,max,label)=>{const n=Number(v);if(!Number.isFinite(n)||n<min||n>max)throw Object.assign(new Error('Revisa '+label+'.'),{status:400});return Math.round(n)};
export function normalizeRush(input){
  const src=input&&typeof input==='object'?input:{};
  const hoursPerDay=Number(src.hoursPerDay??DEFAULT_RUSH.hoursPerDay);
  if(!Number.isFinite(hoursPerDay)||hoursPerDay<1||hoursPerDay>24)throw Object.assign(new Error('Revisa las horas de impresión al día.'),{status:400});
  const given=Array.isArray(src.tiers)?src.tiers:DEFAULT_RUSH.tiers;
  const tiers=DEFAULT_RUSH.tiers.map(def=>{
    const t=given.find(x=>x?.id===def.id)||def;
    if(def.id==='normal')return {...def};
    return {id:def.id,label:def.label,days:int(t.days??def.days,1,60,'los días de '+def.label),base:int(t.base,0,1e6,'el recargo base de '+def.label),
      includedHours:Math.round(Number(t.includedHours??def.includedHours)*10)/10,perExtraHour:int(t.perExtraHour,0,1e6,'el recargo por hora extra de '+def.label)};
  });
  if(!tiers.every(t=>t.id==='normal'||(Number.isFinite(t.includedHours)&&t.includedHours>=0&&t.includedHours<=100)))throw Object.assign(new Error('Revisa las horas incluidas.'),{status:400});
  return {hoursPerDay,tiers};
}
export const addDaysIso=(iso,days)=>{const [y,m,d]=iso.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+days)).toISOString().slice(0,10)};
export function rushFee(tier,ownHours){
  if(!tier||tier.id==='normal')return 0;
  return Math.round(tier.base+Math.max(0,Number(ownHours)-tier.includedHours)*tier.perExtraHour);
}
// Opciones de entrega para un pedido. normalDays = días estimados con la cola actual (cola + este pedido + 1 de margen).
// Una urgencia solo se ofrece si es realmente más rápida que la normal y si las horas del pedido caben antes de la fecha.
export function deliveryOptions({today,ownHours,normalDays,settings=DEFAULT_RUSH}){
  const s=normalizeRush(settings);
  return s.tiers.flatMap(t=>{
    if(t.id==='normal')return [{id:t.id,label:t.label,fee:0,days:normalDays,date:addDaysIso(today,normalDays)}];
    if(t.days>=normalDays)return [];                                   // la entrega normal ya llega antes
    if(ownHours>s.hoursPerDay*Math.max(0,t.days-1))return [];           // no caben las horas de impresión
    return [{id:t.id,label:t.label,fee:rushFee(t,ownHours),days:t.days,date:addDaysIso(today,t.days)}];
  });
}
