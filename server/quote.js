// Cotizador: usa costos comerciales por color. No pretende ser una liquidación FIFO histórica.
import {nonFilamentUnitCost} from '../public/cost-policy.js';
import {requireNumber,safeChoice} from './schema.js';
import {validateColorsFor} from '../public/color-options.js';

const money=n=>Math.round((n+Number.EPSILON)*100)/100;
const todayChile=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function addDays(date,days){const [y,m,d]=date.split('-').map(Number),dt=new Date(Date.UTC(y,m-1,d+days));return dt.toISOString().slice(0,10)}
export function quote(state,payload){
  const product=state.products.find(p=>p.code===payload.code);
  if(!product)throw Object.assign(new Error('Selecciona un producto del catálogo.'),{status:400});
  if(product.active===false)throw Object.assign(new Error('Esta variante está inactiva.'),{status:409});
  const quantity=requireNumber(payload.quantity,'cantidad',{max:10000});
  if(!Number.isInteger(quantity))throw Object.assign(new Error('La cantidad debe ser un número entero.'),{status:400});
  const unitPrice=requireNumber(payload.price??product.price,'precio unitario',{max:1e9});
  const boleta=safeChoice(payload.boleta||'No',['Sí','No'],'Boleta');
  const hoursPerDay=requireNumber(payload.hoursPerDay??10,'horas de impresión al día',{max:24});
  const given=Array.isArray(payload.colors)?payload.colors:[];
  validateColorsFor(product,state.products,
    product.colors.filter(c=>Number(c.grams)>0).map((c,i)=>given[i]||c.color));
  let material=0;const used=new Set(),materials=[];
  for(const [index,c] of product.colors.entries()){
    if(c.grams<=0)continue;
    const color=given[index]||c.color;
    if(product.variantMode==='FIJA' && color!==c.color)throw Object.assign(new Error('Esta variante tiene colores fijos. Selecciona otra variante para elegir colores.'),{status:400});
    if(!color||used.has(color))throw Object.assign(new Error('Elige colores distintos para cada parte.'),{status:400});
    used.add(color);const inv=state.inventory.find(i=>i.color===color);
    if(!inv||!(inv.costPerGram>0))throw Object.assign(new Error(`Falta un costo válido para ${color}. Registra primero el filamento.`),{status:400});
    const grams=money(c.grams*quantity),cost=money(grams*inv.costPerGram);
    material+=cost;
    const available=inv.available||0;
    materials.push({color,grams,cost,available,missing:Math.max(0,grams-available),pricePerGram:inv.costPerGram});
  }
  const otherUnit=nonFilamentUnitCost(product);
  const requested=Array.isArray(payload.packaging)?payload.packaging:[];
  if(requested.length>10)throw Object.assign(new Error('Máximo diez materiales en una cotización.'),{status:400});
  const usedPackaging=new Set(),packaging=[];
  for(const entry of requested){
    if(!entry?.code||!Number(entry.quantity))continue;
    const item=state.packaging?.items?.find(x=>x.code===entry.code&&x.active);
    if(!item)throw Object.assign(new Error('Selecciona un material registrado.'),{status:400});
    const count=requireNumber(entry.quantity,'cantidad de material',{max:100000});
    if(item.kind==='insumo'){
      if(Math.abs(count*10000-Math.round(count*10000))>0.000001)
        throw Object.assign(new Error('Los insumos permiten hasta cuatro decimales.'),{status:400});
    }else if(!Number.isInteger(count))throw Object.assign(new Error('Los empaques deben contarse en unidades completas.'),{status:400});
    if(usedPackaging.has(item.code))throw Object.assign(new Error('No repitas un tipo de empaque.'),{status:400});
    usedPackaging.add(item.code);
    if(count>item.available)throw Object.assign(new Error('No alcanza el stock de '+item.name+'.'),{status:409});
    packaging.push({code:item.code,name:item.name,quantity:count,unitCost:item.unitCost,cost:money(count*item.unitCost)});
  }
  const packagingCost=money(packaging.reduce((a,x)=>a+x.cost,0));
  const other=money(otherUnit*quantity),cost=money(material+other+packagingCost);
  const gross=money(unitPrice*quantity);
  const vat=boleta==='Sí'?money(gross*(state.settings.iva||0.19)/(1+(state.settings.iva||0.19))):0;
  const net=money(gross-vat),profit=money(net-cost);
  const tithe=money(Math.max(0,profit)*(state.settings.tithePercent||.1));
  const savingsSuggested=money(gross*(state.goal.percent||0));
  const pending=['Por hacer','Imprimiendo'];
  const queueHours=state.sales.filter(o=>pending.includes(o.status)).reduce((a,o)=>{
    if(Array.isArray(o.items)&&o.items.length)
     return a+o.items.reduce((sum,item)=>sum+(Number(item.hours)||0),0);
   const p=state.products.find(p=>p.code===o.code);return a+(p?.hours||0)*(o.quantity||0);
  },0);
  const ownHours=quantity*(product.hours||0),days=Math.ceil((queueHours+ownHours)/hoursPerDay)+1;
  return {product:{code:product.code,name:product.name,variantLabel:product.variantLabel,baseCode:product.baseCode},quantity,unitPrice,boleta,hoursPerDay,
    materials,materialCost:money(material),otherCost:other,packaging,packagingCost,cost,gross,vat,net,profit,
    margin:net?money(profit/net):0,tithe,savingsSuggested,
    work:{queueHours:money(queueHours),orderHours:money(ownHours),estimatedDays:days,estimatedDelivery:addDays(todayChile(),days),
      note:'Plazo orientativo: incluye los pedidos pendientes, las horas disponibles por día y un día de margen. No considera averías ni cambios de prioridad.'},
    note:'Costo referencial por precio actual de cada color. No sustituye el costo FIFO definitivo de los lotes consumidos.'};
}
