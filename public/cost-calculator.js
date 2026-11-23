// Simulación interna de costos para productos todavía no incorporados al catálogo.
// Funciones puras. No registra ventas, reservas, compras ni modifica inventario.
import {recipeCost,roundCost} from './cost-policy.js';
const fail=message=>{throw Object.assign(new Error(message),{status:400})};
const money=x=>roundCost(x);
const number=(v,label,{min=0,max=1e9,allowEmpty=false}={})=>{
 if((v===''||v==null)&&allowEmpty)return null;
 if(v===''||v==null||!Number.isFinite(Number(v)))fail('Ingresa un valor válido para '+label+'.');
 const n=Number(v);
 if(n<min||n>max)fail('Revisa '+label+': debe estar entre '+min+' y '+max+'.');
 return n;
};
const text=(v,length)=>String(v||'').trim().slice(0,length);
const roundUp100=n=>Math.ceil((n-1e-9)/100)*100;

/** Los costos por gramo son referencias del inventario, no lecturas de stock reservable. */
export function referenceElectricity(state={},now=new Date().toISOString().slice(0,10)){
 const list=Array.isArray(state.energy?.tariffs)?state.energy.tariffs:[];
 const selected=list.filter(t=>{
  const date=String(t.effectiveFrom||'').slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=now&&Number(t.clpPerKwh)>0;
 }).sort((a,b)=>String(b.effectiveFrom).localeCompare(String(a.effectiveFrom)))[0];
 return {watts:Number(state.energy?.averageWatts)||null,tariff:selected?Number(selected.clpPerKwh):null};
}
export function defaultCostDraft(state={}){
 const first=(state.inventory||[]).find(x=>x.color&&Number(x.costPerGram)>0);
 const elec=referenceElectricity(state);
 return {title:'',color:first?.color||'',grams:0,hours:0,quantity:1,
  manualGramCost:null,watts:elec.watts,tariff:elec.tariff,
  materials:[],otherCost:0,laborCost:0,scrapRate:0,margin:40,
  boleta:false,candidatePrice:0};
}
export function normalizeCostDraft(data={}, {requireTitle=false}={}){
 if(!data||typeof data!=='object'||Array.isArray(data))fail('Simulación inválida.');
 const title=text(data.title,100);
 if(requireTitle&&!title)fail('Indica un nombre para guardar la simulación.');
 const rawMaterials=Array.isArray(data.materials)?data.materials:[];
 if(rawMaterials.length>5)fail('Puedes añadir hasta cinco materiales por unidad.');
 const materials=rawMaterials.filter(x=>x&&x.code).map(x=>({
  code:text(x.code,70),quantity:number(x.quantity,'consumo del material',{min:.0001,max:10000})
 }));
 if(new Set(materials.map(x=>x.code)).size!==materials.length)
  fail('No selecciones dos veces el mismo material.');
 const quantity=number(data.quantity??1,'cantidad',{min:1,max:10000});
 if(!Number.isInteger(quantity))fail('La cantidad debe ser un número entero.');
 const materialCost=data.manualGramCost==null||data.manualGramCost===''?null:
  number(data.manualGramCost,'costo manual por gramo',{min:.000001,max:100000});
 const watts=data.watts==null||data.watts===''?null:
  number(data.watts,'potencia promedio',{min:.000001,max:5000});
 const tariff=data.tariff==null||data.tariff===''?null:
  number(data.tariff,'tarifa eléctrica',{min:.000001,max:1e6});
 const normalized={
  title,color:text(data.color,90),
  grams:number(data.grams??0,'gramos por unidad',{min:0,max:1e6}),
  hours:number(data.hours??0,'horas por unidad',{min:0,max:1e4}),
  quantity,manualGramCost:materialCost,watts,tariff,materials,
  otherCost:number(data.otherCost??0,'otros costos por unidad',{min:0,max:1e8}),
  laborCost:number(data.laborCost??0,'mano de obra por unidad',{min:0,max:1e8}),
  scrapRate:number(data.scrapRate??0,'porcentaje de fallas',{min:0,max:50}),
  margin:number(data.margin??40,'margen deseado',{min:1,max:85}),
  boleta:data.boleta===true||data.boleta==='true',
  candidatePrice:number(data.candidatePrice??0,'precio de venta a comparar',{min:0,max:1e9})
 };
 return normalized;
}
export function calculateCostDraft(state={},draft={},options={}){
 const input=normalizeCostDraft(draft);
 const materials=(state.packaging?.items||[]).filter(x=>x.active!==false);
 const byCode=new Map(materials.map(x=>[x.code,x]));
 const chosen=input.materials.map(x=>({item:byCode.get(x.code),...x}));
 if(chosen.some(x=>!x.item))fail('Un material seleccionado ya no existe o está inactivo.');
 if(chosen.filter(x=>x.item.kind!=='insumo').length>1)
  fail('Selecciona como máximo un empaque por producto.');
 const original=(state.inventory||[]).find(x=>x.color===input.color);
 const inventory=[...(state.inventory||[]).filter(x=>x.color!==input.color)];
 if(input.color)inventory.push({
  color:input.color,costPerGram:input.manualGramCost??original?.costPerGram
 });
 const pack=chosen.find(x=>x.item.kind!=='insumo');
 const fixed=chosen.filter(x=>x.item.kind==='insumo');
 const recipe={
  hours:input.hours,
  colors:input.color&&input.grams>0?[{color:input.color,grams:input.grams}]:[],
  defaultPackaging:pack?{code:pack.code,quantityPerUnit:pack.quantity}:null,
  fixedSupplies:fixed.map(x=>({code:x.code,quantityPerUnit:x.quantity}))
 };
 const breakdown=recipeCost(recipe,inventory,materials,{
  averageWatts:input.watts,clpPerKwh:input.tariff
 });
 const missing=[...breakdown.missing];
 if(input.color&&!original&&input.manualGramCost===null)
  missing.push('precio del filamento no registrado');
 if(!input.color)missing.push('selección del filamento');
 if(input.boleta&&!Number.isFinite(Number(state.settings?.iva)))missing.push('tasa de IVA');
 const iva=Number.isFinite(Number(state.settings?.iva))?Number(state.settings.iva):.19;
 if(input.boleta&&(iva<0||iva>1))missing.push('tasa de IVA inválida');
 const complete=missing.length===0;
 // Provisión: repetir un trabajo completo tras una falla. No es consumo registrado.
 const failAllowance=money(breakdown.unitCost*input.scrapRate/(100-input.scrapRate));
 const unitCost=money(breakdown.unitCost+failAllowance+input.otherCost+input.laborCost);
 const quantityCost=money(unitCost*input.quantity);
 const taxMultiplier=input.boleta?1+iva:1;
 const recommend=percent=>roundUp100(unitCost/(1-percent/100)*taxMultiplier);
 const comparison=[...new Set([Math.max(5,input.margin-10),input.margin,Math.min(85,input.margin+10)])]
  .sort((a,b)=>a-b).map(pct=>({margin:pct,price:complete?recommend(pct):null}));
 const recommended=complete?recommend(input.margin):null;
 const breakEven=complete?roundUp100(unitCost*taxMultiplier):null;
 const evaluate=price=>{
  if(!complete||!Number.isFinite(price)||price<=0)return null;
  const net=price/taxMultiplier,contribution=net-unitCost;
  return {net:money(net),contribution:money(contribution),
   margin:net>0?money(contribution/net*100):null,
   totalProfit:money(contribution*input.quantity)};
 };
 return {
  input,breakdown,failAllowance,unitCost,quantityCost,
  complete,missing:[...new Set(missing)],
  recommended,breakEven,quantity:input.quantity,vatRate:iva,
  recommendedProfit:evaluate(recommended),
  candidateProfit:evaluate(input.candidatePrice),
  comparison
 };
}
export function listCostSimulations(data={}){
 return Array.isArray(data.costSimulations)?data.costSimulations:[];
}
export function saveCostSimulation(data,input={},{
 id='',now=new Date().toISOString(),newId='',referenceState=data.state}={}){
 const normalized=normalizeCostDraft(input,{requireTitle:true});
 const state=referenceState&&typeof referenceState==='object'?referenceState:{};
 const trial=calculateCostDraft(state,normalized);
 if(!trial.complete)fail('Completa los datos de costos antes de guardar: '+trial.missing.join(', ')+'.');
 const records=listCostSimulations(data);
 const existing=id?records.find(x=>x.id===id):null;
 if(id&&!existing)fail('Simulación no encontrada.');
 if(!id&&records.length>=50)fail('Límite de 50 simulaciones guardadas. Elimina alguna antes de continuar.');
 if(!id&&!/^[a-zA-Z0-9_-]{8,100}$/.test(newId))fail('Identificador de simulación inválido.');
 const entry={
  id:existing?.id||newId,createdAt:existing?.createdAt||now,updatedAt:now,
  input:normalized,
  snapshot:{unitCost:trial.unitCost,recommended:trial.recommended,
   quantityCost:trial.quantityCost,margin:normalized.margin,boleta:normalized.boleta}
 };
 data.costSimulations=existing?records.map(x=>x.id===id?entry:x):[entry,...records];
 return entry;
}
export function deleteCostSimulation(data,id){
 const records=listCostSimulations(data);
 if(!records.some(x=>x.id===id))fail('Simulación no encontrada.');
 data.costSimulations=records.filter(x=>x.id!==id);
 return {id,deleted:true};
}
