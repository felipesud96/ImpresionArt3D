// UI de simulaciones internas, separada de las cotizaciones del cliente.
// No modifica stock, productos ni pedidos hasta que el usuario crea el producto.
import {calculateCostDraft,defaultCostDraft,referenceElectricity} from './cost-calculator.js';
const valid=x=>x!==null&&x!==undefined&&x!=='';
const val=x=>valid(x)?String(x):'';
const num=x=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:2}).format(Number(x)||0);

export function costCalculatorPage(state={},draft=null,{esc,clp}){
 const data=draft||defaultCostDraft(state);
 const products=state.inventory||[];
 const materials=(state.packaging?.items||[]).filter(x=>x.active!==false);
 const saved=state.costSimulations||[];
 const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(String(selected)===String(value)?' selected':'')+'>'+esc(label)+'</option>';
 const materialOptions=(selected)=>option('','Seleccionar material',selected)+materials.map(x=>option(x.code,
   x.name+' · '+clp(x.unitCost)+'/un. · '+(x.kind==='insumo'?'Insumo':'Empaque'),selected)).join('');
 const materialRows=(data.materials||[]).map((entry,i)=>'<div class="costcalc-material-row" data-material-row>'+
  '<label><span>Material</span><select name="materialCode">'+materialOptions(entry.code)+'</select></label>'+
  '<label><span>Unidades por producto</span><input name="materialQty" inputmode="decimal" type="number" min="0.0001" max="10000" step="0.0001" value="'+esc(val(entry.quantity))+'"></label>'+
  '<button type="button" class="button light" data-calc-remove-material aria-label="Quitar material '+(i+1)+'">Quitar</button></div>').join('');
 const list=saved.slice(0,50).map(x=>'<article class="costcalc-saved-item">'+
  '<div><strong>'+esc(x.input?.title||'Simulación')+'</strong>'+
  '<small>'+esc(String(x.updatedAt||'').slice(0,10))+' · '+num(x.input?.grams)+' g · '+num(x.input?.hours)+' h · '+num(x.input?.quantity||1)+' un.</small></div>'+
  '<div class="costcalc-saved-cost"><strong>'+clp(x.snapshot?.recommended||0)+'</strong><small>Precio guardado</small></div>'+
  '<div class="costcalc-saved-actions"><button class="button light small" type="button" data-calc-load="'+esc(x.id)+'">Abrir</button>'+
  '<button class="button light small" type="button" data-calc-delete="'+esc(x.id)+'">Eliminar</button></div></article>').join('');
 const reference=referenceElectricity(state);
 return '<section class="costcalc-workspace">'+
  '<div class="page-head"><div><div class="kicker">IMPRESIONART3D / FINANZAS</div>'+
  '<h1>Calculadora de costos 3D</h1><p class="page-subtitle">Evalúa productos nuevos con los costos de tu taller, sin incorporarlos al catálogo ni crear pedidos.</p></div></div>'+
  '<div class="costcalc-layout"><div class="card panel-pad costcalc-editor">'+
  '<div class="section-head"><div><h2>Nuevo producto · simulación</h2><p class="subtle-note">Datos por una unidad, excepto la cantidad solicitada.</p></div>'+
   '<button type="button" class="button light small" id="costCalcNew">Nueva simulación</button></div>'+
  '<form id="costCalculatorForm" autocomplete="off" novalidate>'+
   '<label class="costcalc-full"><span>Nombre de referencia</span><input name="title" type="text" maxlength="100" placeholder="Ej. Nuevo llavero personalizado" value="'+esc(val(data.title))+'"></label>'+
   '<div class="costcalc-fields">'+
    '<label><span>Filamento</span><select name="color">'+option('','Elegir color',data.color)+
      products.map(x=>option(x.color,x.color+' · '+(Number(x.costPerGram)>0?clp(x.costPerGram)+'/g':'Sin costo registrado'),data.color)).join('')+
      option('__manual__','Otro filamento · costo manual',data.color)+'</select></label>'+
    '<label><span>Gramos por unidad</span><input name="grams" type="number" inputmode="decimal" min="0" max="1000000" step="0.01" value="'+esc(val(data.grams))+'" required></label>'+
    '<label><span>Horas por unidad</span><input name="hours" type="number" inputmode="decimal" min="0" max="10000" step="0.01" value="'+esc(val(data.hours))+'" required></label>'+
    '<label><span>Unidades que fabricarás</span><input name="quantity" type="number" min="1" max="10000" step="1" value="'+esc(val(data.quantity))+'" required></label>'+
    '<label class="costcalc-full"><span>Precio manual del filamento por gramo ($, opcional)</span>'+
     '<input name="manualGramCost" type="number" inputmode="decimal" min="0.000001" step="0.0001" placeholder="Vacío = usar costo de Filamentos" value="'+esc(val(data.manualGramCost))+'">'+
     '<small>Solo modifica esta simulación; no cambia el costo registrado en inventario.</small></label>'+
   '</div>'+
   '<div class="costcalc-section-label">Electricidad y gastos</div>'+
   '<div class="costcalc-fields">'+
    '<label><span>Potencia promedio (W)</span><input name="watts" type="number" inputmode="decimal" min="0.000001" max="5000" step="0.1" value="'+esc(val(data.watts))+'" placeholder="Configurar potencia"></label>'+
    '<label><span>Tarifa ($/kWh)</span><input name="tariff" type="number" inputmode="decimal" min="0.000001" step="0.01" value="'+esc(val(data.tariff))+'" placeholder="Configurar tarifa"></label>'+
    '<label><span>Mano de obra por unidad ($)</span><input name="laborCost" type="number" min="0" step="1" value="'+esc(val(data.laborCost))+'"></label>'+
    '<label><span>Otros costos por unidad ($)</span><input name="otherCost" type="number" min="0" step="1" value="'+esc(val(data.otherCost))+'"></label>'+
    '<label><span>Provisión por fallas (%)</span><input name="scrapRate" type="number" min="0" max="50" step="1" value="'+esc(val(data.scrapRate))+'"></label>'+
   '</div>'+
   '<p class="subtle-note costcalc-reference">Referencia del sistema: '+(reference.watts?num(reference.watts)+' W':'potencia sin registrar')+' · '+(reference.tariff?clp(reference.tariff)+'/kWh':'tarifa sin registrar')+'. Puedes cambiar estos valores solo para la simulación.</p>'+
   '<div class="costcalc-section-label">Empaque e insumos</div>'+
   '<div id="costCalcMaterials" class="costcalc-materials">'+materialRows+'</div>'+
   '<button class="button light small" type="button" id="costCalcAddMaterial"'+((data.materials||[]).length>=5?' disabled':'')+'>+ Agregar material</button>'+
   '<p class="subtle-note">Selecciona hasta cinco materiales registrados. Se calcula su costo por cada producto, sin descontar existencias.</p>'+
   '<div class="costcalc-section-label">Precio y margen</div>'+
   '<div class="costcalc-fields">'+
    '<label><span>Margen deseado (%)</span><input name="margin" type="number" min="1" max="85" step="1" value="'+esc(val(data.margin))+'"></label>'+
    '<label><span>Precio que quieres probar ($)</span><input name="candidatePrice" type="number" min="0" step="1" value="'+esc(val(data.candidatePrice))+'" placeholder="Ej. 3500"></label>'+
   '</div>'+
   '<label class="costcalc-check"><input name="boleta" type="checkbox"'+(data.boleta?' checked':'')+'><span>Calcular precio final considerando IVA de la boleta</span></label>'+
   '<div class="costcalc-actions"><button id="costCalcSave" type="button" class="button primary">Guardar simulación</button>'+
    '<button id="costCalcCreate" type="button" class="button light">Crear producto con estos datos</button></div>'+
   '<p class="subtle-note">Guardar una simulación no crea un producto ni genera consumos. Al crear producto se abrirá la ficha para revisarla antes de guardarla.'+(state.dataBackend!=='postgres'?' El guardado compartido está disponible solo con PostgreSQL.':'')+'</p>'+
  '</form></div>'+
  '<aside class="card panel-pad costcalc-results" aria-label="Resumen de costos">'+
   '<h2>Resultado estimado</h2><div id="costCalcResult" aria-live="polite"></div>'+
  '</aside></div>'+
  '<section class="card panel-pad costcalc-library"><div class="section-head"><div><h2>Simulaciones guardadas</h2>'+
   '<p class="subtle-note">Hasta 50 simulaciones guardadas en tu base de datos. Al abrir una, se recalcula con los precios actuales.</p></div>'+
   '<span class="costcalc-count">'+saved.length+' guardadas</span></div>'+
   '<div id="costCalcSavedList">'+(list||'<p class="costcalc-empty">Todavía no tienes simulaciones guardadas.</p>')+'</div>'+
  '</section></section>';
}
export function bindCostCalculator(root,state,{esc,clp,onDraft,onSave,onRemove,onCreate}){
 const form=root.querySelector('#costCalculatorForm');
 if(!form)return;
 const materials=(state.packaging?.items||[]).filter(x=>x.active!==false);
 const money=clp;
 const summary=root.querySelector('#costCalcResult');
 const rowTemplate=()=>'<div class="costcalc-material-row" data-material-row>'+
  '<label><span>Material</span><select name="materialCode"><option value="">Seleccionar material</option>'+
   materials.map(x=>'<option value="'+esc(x.code)+'">'+esc(x.name)+' · '+clp(x.unitCost)+'/un.</option>').join('')+
  '</select></label>'+
  '<label><span>Unidades por producto</span><input name="materialQty" type="number" min="0.0001" max="10000" step="0.0001" value="1"></label>'+
  '<button type="button" class="button light" data-calc-remove-material>Quitar</button></div>';
 const read=()=>{
  const get=k=>form.elements[k]?.value??'';
  const materials=[...form.querySelectorAll('[data-material-row]')].map(row=>({
   code:row.querySelector('[name="materialCode"]').value,
   quantity:row.querySelector('[name="materialQty"]').value
  })).filter(x=>x.code);
  return {title:get('title'),color:get('color'),grams:get('grams'),hours:get('hours'),
   quantity:get('quantity'),manualGramCost:get('manualGramCost'),watts:get('watts'),
   tariff:get('tariff'),laborCost:get('laborCost'),otherCost:get('otherCost'),
   scrapRate:get('scrapRate'),margin:get('margin'),candidatePrice:get('candidatePrice'),
   boleta:form.elements.boleta.checked,materials};
 };
 let current=null;
 const update=()=>{
  const input=read();onDraft(input);
  try{
   const result=calculateCostDraft(state,input);current=result;
   const b=result.breakdown,chosen=result.input;
   let html='<div class="costcalc-breakdown">'+
    '<div><span>Filamento</span><strong>'+money(b.filament)+'</strong></div>'+
    '<div><span>Electricidad</span><strong>'+money(b.electricity)+'</strong></div>'+
    '<div><span>Empaque</span><strong>'+money(b.packaging)+'</strong></div>'+
    '<div><span>Insumos adicionales</span><strong>'+money(b.fixedSupplies)+'</strong></div>'+
    '<div><span>Provisión por fallas</span><strong>'+money(result.failAllowance)+'</strong></div>'+
    '<div><span>Mano de obra</span><strong>'+money(chosen.laborCost)+'</strong></div>'+
    '<div><span>Otros costos</span><strong>'+money(chosen.otherCost)+'</strong></div>'+
    '</div>';
   if(!result.complete){
    html+='<div class="costcalc-warning" role="status"><strong>Faltan datos para sugerir un precio confiable.</strong>'+
     '<span>'+result.missing.map(esc).join(' · ')+'</span></div>';
   }else{
    html+='<div class="costcalc-total"><span>Costo estimado por unidad</span><strong>'+money(result.unitCost)+'</strong>'+
      '<small>'+chosen.quantity+' un. · costo total '+money(result.quantityCost)+'</small></div>'+
     '<div class="costcalc-recommend"><span>Precio sugerido por unidad</span><strong>'+money(result.recommended)+'</strong>'+
      '<small>Margen sobre venta neta: '+chosen.margin+'%'+(chosen.boleta?' · incluye IVA en el precio final':'')+'</small></div>'+
     '<div class="costcalc-break-even">Precio de equilibrio aproximado: <strong>'+money(result.breakEven)+'</strong></div>'+
     '<div class="costcalc-scenarios"><h3>Comparar márgenes</h3>'+
      '<div class="costcalc-comparison">'+result.comparison.map(x=>
       '<button type="button" class="costcalc-scenario" data-calc-price="'+x.price+'"><small>'+x.margin+'% margen</small>'+
        '<strong>'+money(x.price)+'</strong></button>').join('')+'</div></div>';
    if(chosen.candidatePrice>0){
     const v=result.candidateProfit;
     html+='<div class="costcalc-candidate"><span>Si cobras '+money(chosen.candidatePrice)+' por unidad:</span>'+
       '<strong>Contribución: '+money(v.contribution)+'/un.</strong>'+
       '<small>Margen efectivo '+num(v.margin)+'% · '+money(v.totalProfit)+' para '+chosen.quantity+' un.</small></div>';
    }
    if(chosen.color==='__manual__'||chosen.manualGramCost!==null||chosen.laborCost||chosen.otherCost||chosen.scrapRate)
     html+='<p class="subtle-note">Los costos manuales, mano de obra y provisiones son solo para esta simulación. El catálogo utiliza su propia receta e inventario.</p>';
   }
   summary.innerHTML=html;
   root.querySelector('#costCalcSave').disabled=!result.complete||!chosen.title||state.dataBackend!=='postgres';
   root.querySelector('#costCalcCreate').disabled=!result.complete||chosen.color==='__manual__'||!(state.inventory||[]).some(x=>x.color===chosen.color);
  }catch(error){
   current=null;
   summary.innerHTML='<div class="costcalc-warning" role="alert">'+esc(error.message)+'</div>';
   root.querySelector('#costCalcSave').disabled=true;
   root.querySelector('#costCalcCreate').disabled=true;
  }
 };
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 root.querySelector('#costCalcAddMaterial')?.addEventListener('click',()=>{
  const list=root.querySelector('#costCalcMaterials');
  if(list.querySelectorAll('[data-material-row]').length>=5)return;
  list.insertAdjacentHTML('beforeend',rowTemplate());
  root.querySelector('#costCalcAddMaterial').disabled=list.querySelectorAll('[data-material-row]').length>=5;
  update();
 });
 root.querySelector('#costCalcMaterials')?.addEventListener('click',e=>{
  const button=e.target.closest('[data-calc-remove-material]');
  if(!button)return;
  button.closest('[data-material-row]').remove();
  root.querySelector('#costCalcAddMaterial').disabled=false;
  update();
 });
 summary.addEventListener('click',e=>{
  const button=e.target.closest('[data-calc-price]');
  if(!button)return;
  form.elements.candidatePrice.value=button.dataset.calcPrice;
  update();
 });
 root.querySelector('#costCalcSave')?.addEventListener('click',async()=>{
  update();if(!current?.complete)return;
  if(!current.input.title)return;
  await onSave(current.input);
 });
 root.querySelector('#costCalcCreate')?.addEventListener('click',()=>{
  update();if(!current?.complete)return;
  onCreate(current.input,current);
 });
 root.querySelector('#costCalcNew')?.addEventListener('click',()=>{
  onDraft(defaultCostDraft(state),true);
 });
 root.querySelector('#costCalcSavedList')?.addEventListener('click',e=>{
  const open=e.target.closest('[data-calc-load]');
  if(open){onDraft((state.costSimulations||[]).find(x=>x.id===open.dataset.calcLoad)?.input||defaultCostDraft(state),true,open.dataset.calcLoad);return;}
  const remove=e.target.closest('[data-calc-delete]');
  if(remove)onRemove(remove.dataset.calcDelete);
 });
 update();
}
