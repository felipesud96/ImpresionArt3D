// Formularios de pedidos con múltiples productos y precios acordados.
import {orderEstimate} from './cost-policy.js';
// El Catálogo solo aporta valores predeterminados; los pedidos guardan el precio real.
import {selectableColorsFor} from './color-options.js';
import {optionalSupplyFor} from './optional-supply.js';
const num=value=>Number(value);
const money=value=>Math.round((num(value)+Number.EPSILON)*100)/100;
export function orderTotal(lines,rushFee=0,boleta='No',ivaRate=.19){
 const subtotal=money(lines.reduce((sum,p)=>sum+num(p.quantity)*num(p.price??p.unitPrice),0));
 const gross=money(subtotal+num(rushFee));
 const vat=boleta==='Sí'?money(gross*ivaRate/(1+ivaRate)):0;
 return {subtotal,gross,vat,net:money(gross-vat)};
}


export function buildColorDistribution({code,quantity,price,mode='same',colors=[],groups=[],recipeParts=1,availableColors=[],fixed=false}){
 if(!code||!Number.isSafeInteger(Number(quantity))||Number(quantity)<1||!Number.isFinite(Number(price))||Number(price)<=0)
  throw new Error('Indica un producto, cantidad y precio válidos.');
 const q=Number(quantity),unitPrice=Number(price),allowed=new Set(availableColors);
 const valid=color=>typeof color==='string'&&color.length>0&&(!allowed.size||allowed.has(color));
 if(mode==='mixed'){
  if(fixed||recipeParts!==1)throw new Error('Para productos de varios colores en la misma pieza, usa una línea por combinación de colores.');
  if(!groups.length||groups.length>15)throw new Error('Agrega entre 1 y 15 grupos de colores.');
  const names=new Set();let assigned=0;
  const items=groups.map(g=>{
   const color=String(g.color||''),units=Number(g.quantity);
   if(!valid(color)||!Number.isSafeInteger(units)||units<1)throw new Error('Revisa el color y las unidades de cada grupo.');
   if(names.has(color))throw new Error('No repitas un color. Suma las unidades en una sola fila.');
   names.add(color);assigned+=units;
   return {code,price:unitPrice,quantity:units,colors:[color]};
  });
  if(assigned!==q)throw new Error('Los colores deben sumar exactamente '+q+' unidades (asignaste '+assigned+').');
  return items;
 }
 if(mode!=='same')throw new Error('Selecciona cómo se distribuirán los colores.');
 if(colors.length!==recipeParts||colors.some(c=>!valid(c))||new Set(colors).size!==colors.length)
  throw new Error('Revisa los colores de la receta de este producto.');
 return [{code,quantity:q,price:unitPrice,colors}];
}

export function summarizeOrderItemColors(items=[]){
 const groups=new Map();
 for(const item of items){
  const colors=Array.isArray(item.colors)?item.colors.filter(c=>c.color):[];
  const unitPrice=Number(item.unitPrice)||0;
  const mono=colors.length===1;
  const key=[item.code,unitPrice,mono?'one':JSON.stringify(colors.map(c=>c.color)),item.optionalSupply?.units||0,JSON.stringify(item.personalization||[])].join('::');
  if(!groups.has(key))groups.set(key,{
   product:item.product||item.code,code:item.code,unitPrice,quantity:0,subtotal:0,grams:0,
   colors:[],mono,optionalSupply:item.optionalSupply||null,personalization:item.personalization||[]
  });
  const group=groups.get(key);
  group.quantity+=Number(item.quantity)||0;
  group.subtotal+=Number(item.subtotal)||0;
  group.grams+=Number(item.totalGrams)||0;
  if(mono){
   const color=colors[0].color;
   const target=group.colors.find(c=>c.color===color);
   if(target)target.quantity+=Number(item.quantity)||0;
   else group.colors.push({color,quantity:Number(item.quantity)||0});
  }else if(colors.length){
   group.recipe=colors.map(c=>c.color).join(' + ');
  }
 }
 return [...groups.values()];
}

const dateForOrderInput=value=>{const s=String(value||'').trim();return /^\d{2}\/\d{2}\/\d{4}$/.test(s)?s.slice(6)+'-'+s.slice(3,5)+'-'+s.slice(0,2):/^\d{4}-\d{2}-\d{2}$/.test(s)?s:'';};
export function renderMultiOrderForm(state,preset={},h){
 const f=h.field,n=h.numberField,footer=h.submitFooter;
  return '<section class="order-editor-section order-products-section"><div class="order-section-heading"><span class="step-number">1</span><div><h3>Productos y colores</h3><p>'+(preset.editing?'Agrega productos, quita los que ya no quiere o ajusta las cantidades y los colores.':'Agrega los artículos y decide cuántos quieres de cada color.')+'</p></div></div>'+
  '<div id="multiOrderLines" class="multi-order-lines"></div>'+
  '<button type="button" class="button order-add-product" id="multiAddLine">+ Agregar otro producto</button>'+
  '<p class="order-small-help">Si el cliente pide cuatro esferas, usa una sola tarjeta y reparte sus cuatro unidades entre los colores.</p><aside class="order-quick-summary" id="multiOrderQuickSummary" aria-live="polite"></aside></section>'+
  '<section class="order-editor-section order-customer-section"><div class="order-section-heading"><span class="step-number">2</span><div><h3>Cliente y entrega</h3><p>Una sola ficha y un solo cobro para el pedido completo.</p></div></div>'+
  '<div class="order-section-fields">'+
  f('Nombre del cliente','client','text',{required:true,value:preset.client||'',full:true,placeholder:'Nombre y apellido'})+
   f('Fecha del pedido','date','date',{required:true,value:dateForOrderInput(preset.date)||h.today(),hint:preset.editing?'Se conserva la fecha original para no alterar meses anteriores.':''})+
  f('Fecha de entrega acordada','delivery','date',{value:preset.delivery||''})+
  f('WhatsApp (opcional)','phone','tel',{value:preset.phone||'',placeholder:'56912345678'})+
  f('Boleta','boleta','select',{value:preset.boleta||'No',optionsList:['No','Sí']})+
   f('Avance del pedido','status','select',{value:preset.status||'Por hacer',optionsList:['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado']})+
  (preset.editing?'':f('¿Ya pagó?','payment','select',{value:'Pendiente',optionsList:[{value:'Pendiente',label:'Aún no paga'},{value:'Abono',label:'Dejó un abono'},{value:'Pagado',label:'Pagó todo'}]})+
   n('Monto del abono ($)','paidAmount',{min:1,step:1,hint:'Lo que ya recibiste. El saldo queda como pendiente.'})+
   f('Medio de pago o nota','paymentNote','text',{placeholder:'Ej. Transferencia, efectivo',hint:'Opcional'}))+
  '</div></section>'+
  '<section class="order-editor-section order-total-section"><div class="order-section-heading"><span class="step-number">3</span><div><h3>Precio final y resumen</h3><p>Comprobamos unidades, filamento y montos antes de guardar.</p></div></div>'+
  '<div class="order-section-fields">'+
   n('Recargo por urgencia ($)','rushFee',{value:preset.rushFee||0,min:0,step:1,full:true,hint:'Opcional: se aplica una sola vez al pedido.'})+
   f('Motivo del recargo (opcional)','urgencyNote','text',{value:preset.urgencyNote||'',full:true,placeholder:'Ej. Entrega en el mismo día'})+
  f('Observaciones del pedido','detail','textarea',{value:preset.detail||'',full:true,placeholder:'Nombres, personalizaciones y detalles especiales'})+
  '</div><div id="multiOrderSummary" class="order-total-preview" role="status" aria-live="polite">Completa el pedido para revisar el total.</div>'+
   '<p class="order-small-help">'+(preset.editing?'Conservaremos el número, los abonos y los empaques ya asignados. Corrige las bolsas por separado con «Editar bolsas».':'Los precios y materiales de este pedido quedarán registrados. El Catálogo no cambia.')+'</p></section>'+
   footer(preset.editing?'Guardar cambios del pedido':'Guardar pedido completo');
}

export function bindMultiOrderForm(form,state,preset={},h){
 const products=(state.products||[]).filter(p=>p.active!==false&&!p.archivedAt);
 const all=products.filter(p=>!p.isVariant||products.some(b=>b.code===p.baseCode));
 const payBox=form.elements.payment,abonoField=form.elements.paidAmount?.closest('.field'),noteField=form.elements.paymentNote?.closest('.field');
 if(payBox){const sync=()=>{if(abonoField)abonoField.hidden=payBox.value!=='Abono';if(noteField)noteField.hidden=payBox.value==='Pendiente';if(abonoField&&payBox.value!=='Abono')form.elements.paidAmount.value=''};payBox.addEventListener('change',sync);sync()}
 const mount=form.querySelector('#multiOrderLines'),add=form.querySelector('#multiAddLine');
 const maxItems=15,esc=h.esc,clp=h.clp,amount=h.amount;
 let lineCounter=0;
 const bases=all.filter(p=>!p.isVariant);
 const baseCodes=bases.map(p=>'<option value="'+esc(p.code)+'">'+esc(p.name)+'</option>').join('');
 const members=baseCode=>all.filter(p=>p.code===baseCode||(p.isVariant&&p.baseCode===baseCode))
  .sort((a,b)=>Number(a.sizeCm||0)-Number(b.sizeCm||0));
 const setupSizeOptions=(row,wanted)=>{
  const baseCode=row.querySelector('[data-role=base-code]').value;
  const root=bases.find(p=>p.code===baseCode);
  const variants=members(baseCode);
  const select=row.querySelector('[data-role=code]'),wrap=select.closest('.order-variant-field');
  wrap.hidden=variants.length<=1;
  wrap.querySelector('span').textContent=root?.sizeVariantGroup?'Tamaño':'Variante / receta';
  select.innerHTML=variants.map(p=>'<option value="'+esc(p.code)+'">'+
   esc(root?.sizeVariantGroup?(p.variantLabel||p.dimensions):p.variantLabel||'Principal')+
   ' · '+clp(p.price)+'</option>').join('');
  select.value=variants.some(v=>v.code===wanted)?wanted:variants[0]?.code||'';
 };
 const inputMarkup=(role,label,value,min,step)=>'<label class="field"><span>'+label+'</span><input data-role="'+role+'" type="number" required min="'+min+'" step="'+step+'" value="'+esc(value)+'"></label>';
 const getProduct=row=>all.find(p=>p.code===row.querySelector('[data-role=code]')?.value);
 const recipe=p=>(p?.colors||[]).filter(c=>num(c.grams)>0);
 const extraFor=row=>optionalSupplyFor(getProduct(row),state.products);
 const photoCandidate=product=>/porta[ -]?foto|porta[ -]?retrato|marco[ -]?foto|marco[ -]?retrato/i.test(String(product?.name||'')+' '+String(product?.category||''));
 const photoVisibility=product=>Boolean(optionalSupplyFor(product,state.products)||photoCandidate(product));
 const extraForByProduct=p=>optionalSupplyFor(p,state.products);
 const customizationFor=row=>{
  const source=getProduct(row);
  return source?.personalizationFields?.length?source.personalizationFields:
   (state.products||[]).find(x=>x.code===source?.baseCode&&!x.isVariant)?.personalizationFields||[];
 };
 const choices=row=>selectableColorsFor(getProduct(row),state.products,state.inventory);
 const colorMode=row=>row.querySelector('[data-role=color-mode]:checked')?.value||'same';
 const splitEntries=row=>[...row.querySelectorAll('.multi-color-entry')].map(e=>({
  color:e.querySelector('[data-role=split-color]').value,
  quantity:num(e.querySelector('[data-role=split-qty]').value),addOnUnits:num(e.querySelector('[data-role=split-addon]')?.value||0)
 }));
 const selectedColors=row=>[...row.querySelectorAll('[data-color-index]')].map(e=>e.value);
 const plural=(count,color)=>amount(count)+' '+color+(count===1?'':'');
 function appendSplitRow(row,presetColor='',presetQty=1){
  const holder=row.querySelector('.multi-color-entries'),palette=choices(row);
  if(holder.children.length>=maxItems||holder.children.length>=palette.length)return;
  const used=new Set(splitEntries(row).map(e=>e.color));
  const next=palette.find(c=>!used.has(c))||palette[0];
  const chosen=palette.includes(presetColor)?presetColor:next;
  const opt=extraFor(row);
  const child=document.createElement('div');
  child.className='multi-color-entry';
  child.innerHTML='<label class="field"><span>Color</span><select data-role="split-color" aria-label="Color del grupo">'+
   palette.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'</select></label>'+
   inputMarkup('split-qty','Unidades',presetQty,1,1)+
   (opt?'<label class="field"><span>Con '+esc(opt.label.toLowerCase())+'</span><input type="number" data-role="split-addon" min="0" max="'+esc(presetQty)+'" step="1" value="0"></label>':'')+
   '<button class="button small" type="button" data-remove-color aria-label="Quitar este grupo de color">Quitar</button>';
  holder.append(child);
  child.querySelector('[data-role=split-color]').value=chosen;
  child.querySelector('[data-remove-color]').addEventListener('click',()=>{
   if(holder.children.length<=1)return;
   child.remove();refreshRow(row);
  });
  child.querySelectorAll('input,select').forEach(e=>e.addEventListener('input',()=>refreshRow(row)));
 }
 function displayColors(row,requested=[],personalization=[]){
  const p=getProduct(row),parts=recipe(p),palette=choices(row);
  const opt=extraFor(row);
  const holder=row.querySelector('.multi-order-colors');
  holder.innerHTML=parts.map((part,i)=>{
   const selected=palette.includes(requested[i])?requested[i]:palette.includes(part.color)?part.color:palette[0]||part.color;
   return '<label class="field"><span>'+(parts.length===1?'Color de todas las unidades':'Parte '+(i+1)+' · '+amount(part.grams)+' g/un.')+'</span>'+
    '<select data-color-index="'+i+'" '+(p.variantMode==='FIJA'?'disabled':'')+'>'+
    [...new Set([selected,...palette])].map(c=>'<option value="'+esc(c)+'" '+(c===selected?'selected':'')+'>'+esc(c)+'</option>').join('')+
    '</select></label>';
  }).join('')||'<p class="order-help-warning">Este producto necesita una receta con gramos antes de venderlo.</p>';
  holder.querySelectorAll('select').forEach(sel=>sel.addEventListener('change',()=>refreshRow(row)));
  const canMix=parts.length===1&&p.variantMode!=='FIJA'&&palette.length>1;
  const modes=row.querySelector('.multi-order-mode');
  modes.hidden=!canMix;
  row.querySelectorAll('[data-role=color-mode]').forEach(input=>{
   input.disabled=!canMix;
   if(!canMix)input.checked=input.value==='same';
  });
  row.querySelector('.multi-order-reference').textContent='Precio de Catálogo: '+clp(p.price)+' por unidad · '+amount(p.grams)+' g/un.';
  row.querySelector('.multi-color-entries').innerHTML='';
  const section=row.querySelector('.order-optional-supply');
  const candidate=photoVisibility(p);
  section.hidden=!candidate;
  section.classList.toggle('photo-unconfigured',candidate&&!opt);
  const photoHint=row.querySelector('.order-photo-unconfigured');
  if(photoHint)photoHint.hidden=!!opt;
  const yesChoice=row.querySelector('[data-role=photo-choice][value=yes]');
  yesChoice.disabled=!opt;
  if(opt){
   const material=state.packaging?.items?.find(x=>x.code===opt.code);
   row.querySelector('.order-optional-name').textContent=/foto|fotograf/i.test(opt.label)?'¿Incluye fotografía impresa?':'¿Incluye '+opt.label+'?';
   row.querySelector('.order-optional-description').textContent=
    'Con foto: +'+clp(opt.pricePerSelection)+' por unidad con fotografía. Consume '+amount(opt.unitsPerSelection)+
    ' unidad(es) de '+(material?.name||'insumo')+'.';
  }else if(candidate){
   row.querySelector('.order-optional-name').textContent='¿Incluye fotografía impresa?';
   row.querySelector('.order-optional-description').textContent=
    'Puedes ofrecer este portafotos con foto, pero falta definir el papel y el precio adicional en el Catálogo.';
  }
  row.querySelector('[data-role=addon-qty]').value=0;
  row.querySelector('[data-role=photo-choice][value=no]').checked=true;
  row.querySelector('.order-allowed-colors').textContent=palette.length
   ?'Colores permitidos en el Catálogo: '+palette.join(', ')
   :'Este producto no tiene colores disponibles. Revisa su paleta en el Catálogo.';
  row.querySelector('.recipe-hint').textContent=parts.length>1
   ?'Esta receta usa varios colores en una sola pieza. Para pedir combinaciones distintas, agrega otra tarjeta del mismo producto.'
   :p.variantMode==='FIJA'?'Variante con color fijo: elige otra variante para cambiar el color.'
   :'Elige un color para todas, o reparte las unidades entre diferentes colores.';
  const custom=row.querySelector('.order-customization-section');
  const definitions=customizationFor(row);
  custom.hidden=!definitions.length;
  custom.querySelector('.order-customization-fields').innerHTML=definitions.map((field,i)=>{
   const value=personalization.find(x=>x?.label===field.label)?.value||'';
   const attrs='data-custom-label="'+esc(field.label)+'" data-custom-type="'+esc(field.type||'text')+'" placeholder="'+esc(field.placeholder||'')+'" maxlength="250" '+(field.required?'required':'');
   return '<label class="field"><span>'+esc(field.label)+(field.required?' *':'')+'</span>'+
    (field.type==='textarea'?'<textarea '+attrs+'>'+esc(value)+'</textarea>':
     '<input type="'+(field.type==='date'?'date':'text')+'" '+attrs+' value="'+esc(value)+'">')+'</label>';
  }).join('');
  updateMode(row);
 }
 function updateCounter(row){
  const counter=row.querySelector('.multi-color-counter');
  const entries=splitEntries(row),assigned=entries.reduce((sum,e)=>sum+(Number.isFinite(e.quantity)?e.quantity:0),0);
  const expected=Number(row.querySelector('[data-role=quantity]').value)||0;
  const distinct=entries.every((e,i)=>entries.findIndex(other=>other.color===e.color)===i);
  const valid=assigned===expected&&distinct&&entries.every(e=>Number.isSafeInteger(e.quantity)&&e.quantity>0&&Number.isSafeInteger(e.addOnUnits)&&e.addOnUnits>=0&&e.addOnUnits<=e.quantity);
  counter.textContent='Asignadas: '+assigned+' de '+expected+' unidades'+(valid?' ✓':assigned<expected?' · faltan '+(expected-assigned):assigned>expected?' · sobran '+(assigned-expected):' · revisa los colores');
  if(!distinct)counter.textContent+=' · color repetido';
  counter.classList.toggle('neg',!valid);
  row.querySelector('[data-add-color]').disabled=entries.length>=choices(row).length||entries.length>=maxItems;
  return valid;
 }
 const wantsPhoto=row=>row.querySelector('[data-role=photo-choice]:checked')?.value==='yes';
 function syncPhotoControls(row){
  const option=extraFor(row),selected=!!option&&wantsPhoto(row),mixed=colorMode(row)==='mixed';
  row.classList.toggle('photo-selected',selected);
  row.querySelector('.order-addon-same').hidden=!selected||mixed;
  row.querySelector('.order-addon-mixed').hidden=!selected||!mixed;
  row.querySelector('[data-role=addon-qty]').disabled=!selected||mixed;
  for(const el of row.querySelectorAll('[data-role=split-addon]')){
   el.disabled=!selected||!mixed;
   el.closest('.field').hidden=!selected;
  }
  const extras=countAddOns(row);
  const total=Number(row.querySelector('[data-role=quantity]').value)||0;
  const output=row.querySelector('.order-photo-status');
  if(output)output.textContent=selected
   ?extras.units+' de '+total+' unidades con '+option.label.toLowerCase()+' · adicional '+clp(extras.surcharge)
   :'Sin '+(option?.label||'fotografía impresa').toLowerCase()+' · sin costo adicional';
 }
 function updateMode(row){
  const mixed=colorMode(row)==='mixed';
  row.querySelector('.multi-color-distribution').hidden=!mixed;
  row.querySelector('.multi-order-colors').hidden=mixed;
  // Cantidades opcionales visibles únicamente al seleccionar «Con foto».
  if(mixed&&!row.querySelector('.multi-color-entries').children.length){
   appendSplitRow(row,choices(row)[0],Math.max(1,num(row.querySelector('[data-role=quantity]').value)||1));
  }
  row.querySelectorAll('.multi-color-distribution input,.multi-color-distribution select').forEach(el=>el.disabled=!mixed);
  syncPhotoControls(row);
  updateCounter(row);
 }
 function lineParts(row){
  const p=getProduct(row),q=Number(row.querySelector('[data-role=quantity]').value)||0;
  if(!p||q<=0)return [];
  if(colorMode(row)==='mixed')
   return splitEntries(row).filter(x=>x.quantity>0).map(e=>({color:e.color,grams:e.quantity*num(recipe(p)[0]?.grams),quantity:e.quantity}));
  return selectedColors(row).map((color,i)=>({color,grams:q*num(recipe(p)[i]?.grams),quantity:q}));
 }
 function countAddOns(row){
  const opt=extraFor(row);
  if(!opt)return {units:0,surcharge:0,cost:0,valid:true};
  const total=Number(row.querySelector('[data-role=quantity]').value)||0;
  const units=!wantsPhoto(row)?0:colorMode(row)==='mixed'
   ?splitEntries(row).reduce((sum,x)=>sum+x.addOnUnits,0)
   :Number(row.querySelector('[data-role=addon-qty]').value||0);
  const valid=Number.isSafeInteger(units)&&units>=0&&units<=total;
  const material=state.packaging?.items?.find(x=>x.code===opt.code);
  return {units,surcharge:units*Number(opt.pricePerSelection||0),
   cost:units*Number(opt.unitsPerSelection||0)*Number(material?.unitCost||0),valid};
 }
 function refreshRow(row){
  updateCounter(row);
  const parts=lineParts(row),q=Number(row.querySelector('[data-role=quantity]').value)||0;
  const groups=colorMode(row)==='mixed'?splitEntries(row).map(e=>plural(e.quantity,e.color)).join(' · '):selectedColors(row).length===1?plural(q,selectedColors(row)[0]):selectedColors(row).join(' + ');
  const grams=parts.reduce((sum,c)=>sum+c.grams,0);
  const extra=countAddOns(row);
  const estimate=orderEstimate(getProduct(row),parts,q,state.inventory,extra.cost);
  syncPhotoControls(row);
  row.querySelector('.multi-color-line-summary').textContent='Pedido: '+groups+' · '+amount(grams)+' g'+
   (extra.units?' · '+extra.units+' con '+extraFor(row).label.toLowerCase():'')+
   ' · fabricación estimada '+(estimate.complete?clp(estimate.cost):'revisar costos');
  row.querySelector('[data-role=addon-qty]').max=q;
  for(const e of row.querySelectorAll('.multi-color-entry')){
   const addon=e.querySelector('[data-role=split-addon]');
   if(addon)addon.max=e.querySelector('[data-role=split-qty]')?.value||0;
  }
  drawSummary();
 }
 function drawSummary(){
  const lines=[...mount.querySelectorAll('.multi-order-line')].map(row=>{
   const q=Number(row.querySelector('[data-role=quantity]')?.value)||0;
   const extras=countAddOns(row);
    return {quantity:q,price:(Number(row.querySelector('[data-role=price]')?.value)||0)+(q?extras.surcharge/q:0),
     product:getProduct(row),parts:lineParts(row),mode:colorMode(row),extras,
     valid:extras.valid&&(colorMode(row)!=='mixed'||row.querySelector('.multi-color-counter')?.classList.contains('neg')!==true)};
  });
  const extra=Number(form.elements.rushFee?.value)||0;
  const total=orderTotal(lines,extra,form.elements.boleta?.value,state.settings?.iva||.19);
  const grams=new Map();let cost=0;const costWarnings=new Set();
  for(const line of lines){
   const estimate=orderEstimate(line.product,line.parts,line.quantity,state.inventory,line.extras.cost);
   cost+=estimate.cost;
   for(const item of estimate.missing)costWarnings.add(item);
   for(const part of line.parts)grams.set(part.color,(grams.get(part.color)||0)+part.grams);
  }
  cost=money(cost);
   const originalColors=new Map((preset.originalColors||[]).map(c=>[c.color,Number(c.grams)||0]));
   const shortages=[...grams].filter(([color,used])=>used>(Number(state.inventory.find(i=>i.color===color)?.available)||0)+(preset.editing?(originalColors.get(color)||0):0)+0.001);
  const bad=lines.some(l=>!l.valid);
  const formatted=lines.reduce((sum,l)=>sum+l.quantity,0);
  const totalGrams=[...grams.values()].reduce((sum,v)=>sum+v,0);
  const node=form.querySelector('#multiOrderSummary');
  const photoSummary=lines.filter(x=>x.product).map(x=>{
   const option=extraForByProduct(x.product);
   const label=option?.label||'Fotografía impresa';
   const message=option
    ?(x.extras.units?label+': Sí · '+x.extras.units+' un. · '+clp(x.extras.surcharge):label+': No')
    :(photoCandidate(x.product)?'Foto: pendiente de configurar en Catálogo':'Sin adicional configurado');
   return '<div class="order-photo-summary-row"><strong>'+esc(x.product.name||x.product.code)+' · '+amount(x.quantity)+' un.</strong><span>'+esc(message)+'</span></div>';
  }).join('');
  const quick=form.querySelector('#multiOrderQuickSummary');
  if(quick)quick.innerHTML='<div class="order-quick-top"><span>Resumen del pedido</span><strong>'+clp(total.gross)+'</strong></div>'+
   '<p>'+amount(formatted)+' unidad(es) · '+amount(totalGrams)+' g de filamento</p>'+
   (photoSummary||'<p>Agrega productos para continuar.</p>')+
   '<p class="order-quick-note">Todos los valores en pesos chilenos (CLP).</p>';
  node.innerHTML='<div class="order-preview-metrics"><div><small>Productos</small><strong>'+amount(formatted)+' unidades</strong></div>'+
   '<div><small>Filamento estimado</small><strong>'+amount(totalGrams)+' g</strong></div>'+
   '<div><small>Venta total</small><strong>'+clp(total.gross)+'</strong></div></div>'+
   '<div class="order-preview-finance"><span>Fabricación estimada '+(costWarnings.size?'Sin datos completos':clp(cost))+'</span><strong>'+(costWarnings.size?'Margen pendiente de costos':'Margen referencial '+clp(total.net-cost))+'</strong></div>'+
   (costWarnings.size?'<p class="order-help-warning">Completa los costos antes de confiar en el margen: '+[...costWarnings].map(esc).join(', ')+'.</p>':'')+
   (bad?'<p class="order-help-warning">Revisa la distribución de colores: debe sumar la cantidad de unidades.</p>':'')+
    (shortages.length?'<p class="order-help-warning">Atención al stock: '+shortages.map(x=>esc(x[0])).join(', ')+'. Puedes revisar Filamentos antes de imprimir.</p>':'')+
    (preset.editing?'<div class="order-edit-comparison">'+
      '<div><small>Total anterior</small><strong>'+clp(preset.originalGross||0)+'</strong></div>'+
      '<div><small>Nuevo total</small><strong>'+clp(total.gross)+'</strong></div>'+
      '<div><small>Ya recibido</small><strong>'+clp(preset.alreadyPaid||0)+'</strong></div>'+
      '<div><small>Nuevo saldo</small><strong>'+clp(Math.max(0,total.gross-(preset.alreadyPaid||0)))+'</strong></div></div>'+
      (total.gross+0.01<(preset.alreadyPaid||0)?'<p class="order-help-warning">El nuevo total no puede ser menor que los pagos ya recibidos. Concilia la devolución antes de guardar.</p>':'')+
      '<p class="order-small-help">Los costos de recetas antiguas sin cambios se conservarán. Los artículos nuevos usan costos actuales.</p>':'');
   const submit=form.querySelector('[type=submit]');
   if(submit)submit.disabled=bad||(preset.editing&&total.gross+0.01<(preset.alreadyPaid||0));
  add.disabled=mount.children.length>=maxItems;
 }
 function renumber(){
  [...mount.children].forEach((row,i)=>{
   row.querySelector('.multi-order-number').textContent='Artículo '+(i+1);
   row.querySelector('[data-remove-order-line]').disabled=mount.children.length===1;
  });
 }
 function createLine(presetLine={}){
  if(mount.children.length>=maxItems)return;
  const chosen=all.find(p=>p.code===presetLine.code)||all[0];
  if(!chosen)return;
  const id='order-color-mode-'+(++lineCounter);
  const row=document.createElement('section');
  row.className='multi-order-line';
  row.innerHTML='<div class="multi-order-line-head"><h4 class="multi-order-number">Artículo</h4><button class="button small" type="button" data-remove-order-line>Quitar</button></div>'+
   '<div class="order-product-selector"><label class="field"><span>Producto</span><select data-role="base-code" required>'+baseCodes+'</select></label>'+
   '<label class="field order-variant-field"><span>Tamaño / variante</span><select data-role="code" required></select></label></div>'+
   '<div class="multi-order-pair">'+inputMarkup('quantity','Cantidad total',presetLine.quantity||1,1,1)+
   inputMarkup('price','Precio por unidad ($)',presetLine.unitPrice??chosen.price,1,1)+'</div>'+
   '<p class="multi-order-reference"></p>'+
   '<section class="order-optional-supply" hidden><div class="order-photo-heading"><span class="order-photo-icon" aria-hidden="true">▧</span><div><h5 class="order-optional-name">¿Incluye fotografía impresa?</h5><p class="order-photo-lead">Indica lo que solicitó el cliente.</p></div></div><p class="order-optional-description"></p>'+
   '<div class="order-photo-choices" role="group" aria-label="Fotografía impresa">'+
   '<label class="order-photo-choice"><input type="radio" name="photo-choice-'+id+'" data-role="photo-choice" value="no" checked><span>Sin foto</span></label>'+
   '<label class="order-photo-choice"><input type="radio" name="photo-choice-'+id+'" data-role="photo-choice" value="yes"><span>Con foto impresa</span></label></div>'+
   '<p class="order-photo-status" aria-live="polite">Sin fotografía impresa · sin costo adicional</p>'+
   '<div class="order-photo-unconfigured" hidden><strong>Primero configura la foto en el Catálogo</strong><p>Selecciona el papel fotográfico y define cuánto cobrar por fotografía. Así el pedido podrá descontar el insumo automáticamente.</p><button type="button" class="button small light" data-configure-photo>Configurar fotografía de este producto</button></div>'+
   '<div class="order-addon-same" hidden><label class="field"><span>Unidades con foto</span>'+
   '<input type="number" data-role="addon-qty" min="0" step="1" value="0"></label></div>'+
   '<p class="order-addon-mixed" hidden>En cada fila de color, indica cuántas unidades llevarán foto impresa.</p></section>'+

   '<div class="multi-order-color-section"><h5>¿De qué colores los quiere el cliente?</h5><p class="order-allowed-colors"></p><p class="recipe-hint"></p>'+
   '<div class="multi-order-mode">'+
   '<label class="order-mode-choice"><input type="radio" data-role="color-mode" name="'+id+'" value="same" checked><span><strong>Todas iguales</strong><small>Un solo color para todas las unidades</small></span></label>'+
   '<label class="order-mode-choice"><input type="radio" data-role="color-mode" name="'+id+'" value="mixed"><span><strong>Repartidas por color</strong><small>Ej.: 2 blancas, 1 roja y 1 amarilla</small></span></label></div>'+
   '<div class="multi-order-colors"></div>'+
   '<div class="multi-color-distribution" hidden><div class="multi-color-entries"></div>'+
   '<button type="button" class="button small" data-add-color>+ Agregar otro color</button>'+
   '<p class="multi-color-counter" aria-live="polite"></p></div>'+
   '<div class="multi-color-line-summary" aria-live="polite"></div></div>'+
'<section class="order-customization-section" hidden><h5>Personalización del cliente</h5><p class="order-small-help">Estos datos quedarán guardados en este artículo del pedido.</p><div class="order-customization-fields"></div></section>';
  mount.append(row);
  row.querySelector('[data-role=base-code]').value=chosen.isVariant?chosen.baseCode:chosen.code;
  setupSizeOptions(row,chosen.code);
  displayColors(row,(presetLine.colors||[]).map(x=>typeof x==='string'?x:x.color),presetLine.personalization||[]);
  const initialPhotoUnits=Number(presetLine.optionalSupply?.units??presetLine.addOnUnits??0);
  row.querySelector('[data-role=addon-qty]').value=initialPhotoUnits;
  row.querySelector('[data-role=photo-choice][value='+(initialPhotoUnits?'yes':'no')+']').checked=true;
  syncPhotoControls(row);
  row.querySelector('[data-configure-photo]').addEventListener('click',()=>{
   const product=getProduct(row);
   const base=state.products.find(x=>x.code===(product?.baseCode||product?.code)&&!x.isVariant)||product;
   h.onConfigurePhoto?.(base);
  });
  row.querySelector('[data-role=base-code]').addEventListener('change',()=>{
   setupSizeOptions(row);
   const p=getProduct(row);
   row.querySelector('[data-role=price]').value=p.price;
   row.querySelector('[data-role=color-mode][value=same]').checked=true;
   displayColors(row);refreshRow(row);
  });
  row.querySelector('[data-role=code]').addEventListener('change',()=>{
   const p=getProduct(row);
   row.querySelector('[data-role=price]').value=p.price;
   row.querySelector('[data-role=color-mode][value=same]').checked=true;
   displayColors(row);refreshRow(row);
  });
  row.querySelectorAll('[data-role=price],[data-role=quantity],[data-role=addon-qty]').forEach(el=>el.addEventListener('input',()=>{
   if(el.dataset.role==='quantity'&&colorMode(row)==='mixed'&&row.querySelector('.multi-color-entries').children.length===1)
    row.querySelector('[data-role=split-qty]').value=el.value;
   refreshRow(row);
  }));
  row.querySelectorAll('[data-role=color-mode]').forEach(el=>el.addEventListener('change',()=>{updateMode(row);refreshRow(row)}));
  row.querySelectorAll('[data-role=photo-choice]').forEach(el=>el.addEventListener('change',()=>{
   if(!wantsPhoto(row)){
    row.querySelector('[data-role=addon-qty]').value=0;
    row.querySelectorAll('[data-role=split-addon]').forEach(field=>field.value=0);
   }else if(colorMode(row)==='same'){
    row.querySelector('[data-role=addon-qty]').value=Math.max(1,Number(row.querySelector('[data-role=addon-qty]').value)||0);
   }else{
    const first=row.querySelector('[data-role=split-addon]');
    if(first)first.value=Math.min(Number(first.closest('.multi-color-entry').querySelector('[data-role=split-qty]').value)||1,Math.max(1,Number(first.value)||0));
   }
   syncPhotoControls(row);refreshRow(row);
  }));
  row.querySelector('[data-add-color]').addEventListener('click',()=>{
   const first=[...row.querySelectorAll('[data-role=split-qty]')].find(el=>Number(el.value)>1);
   if(first)first.value=Number(first.value)-1;
   appendSplitRow(row,'',1);refreshRow(row);
  });
  row.querySelector('[data-remove-order-line]').addEventListener('click',()=>{
   if(mount.children.length<=1)return;
   row.remove();renumber();drawSummary();
  });
  renumber();refreshRow(row);
 }
 add.addEventListener('click',()=>createLine());
 const entries=preset?.items?.length?preset.items:preset?.code?[preset]:[{}];
 entries.slice(0,maxItems).forEach(createLine);
  if(preset.editing){
   if(form.elements.date)form.elements.date.readOnly=true;
   if(form.elements.boleta)form.elements.boleta.disabled=true;
   if(form.elements.status)form.elements.status.disabled=true;
  }
 const customer=form.elements.client;
 const datalist=document.createElement('datalist');datalist.id='multiCustomerSuggestions';
 datalist.innerHTML=(state.insights?.customers||[]).map(c=>'<option value="'+esc(c.name)+'"></option>').join('');
 form.append(datalist);customer.setAttribute('list',datalist.id);
 customer.addEventListener('change',()=>{
  const found=(state.insights?.customers||[]).find(c=>c.name.toLowerCase()===customer.value.trim().toLowerCase());
  if(found&&form.elements.phone&&!form.elements.phone.value)form.elements.phone.value=found.phone||'';
 });
 ['rushFee','boleta'].forEach(name=>form.elements[name]?.addEventListener('input',drawSummary));
 drawSummary();
}

export function serializeMultiOrderForm(form,state=null){
 const rows=[...form.querySelectorAll('.multi-order-line')];
 if(!rows.length||rows.length>15)throw new Error('Agrega entre 1 y 15 productos.');
 const items=rows.flatMap((row,i)=>{
  const code=row.querySelector('[data-role=code]').value;
  const quantity=Number(row.querySelector('[data-role=quantity]').value);
  const price=Number(row.querySelector('[data-role=price]').value);
  const mode=row.querySelector('[data-role=color-mode]:checked')?.value||row.querySelector('[data-role=color-mode]')?.value||'same';
  const fields=[...row.querySelectorAll('[data-color-index]')].map(x=>x.value);
  const parts=fields.length;
  const withPhoto=row.querySelector('[data-role=photo-choice]:checked')?.value==='yes';
  const groups=[...row.querySelectorAll('.multi-color-entry')].map(g=>({
   color:g.querySelector('[data-role=split-color]').value,
   quantity:Number(g.querySelector('[data-role=split-qty]').value),
   addOnUnits:withPhoto?Number(g.querySelector('[data-role=split-addon]')?.value||0):0
  }));
  // Si tenemos el estado cargado, la paleta del Catálogo prevalece sobre
  // cualquier opción manipulada o antigua que quede en el formulario.
  const product=state?.products?.find(p=>p.code===code&&p.active!==false&&!p.archivedAt);
  if(state&&!product)throw new Error('Artículo '+(i+1)+': el producto ya no está disponible. Vuelve a abrir el pedido.');
  const palette=state?selectableColorsFor(product,state.products,state.inventory)
    :(mode==='mixed'?groups.map(x=>x.color):fields);
  if(state&&!palette.length)throw new Error('Artículo '+(i+1)+': configura colores disponibles en el Catálogo.');
  try{
   const lines=buildColorDistribution({
    code,quantity,price,mode,colors:fields,groups,
    recipeParts:state?(product.colors||[]).filter(c=>Number(c.grams)>0).length:parts,
    fixed:state?product.variantMode==='FIJA':false,availableColors:palette
   });
   const option=state?optionalSupplyFor(product,state.products):null;
   const personalization=[...row.querySelectorAll('[data-custom-label]')].map(input=>({
    label:input.dataset.customLabel,value:String(input.value||'').trim()
   })).filter(x=>x.value);
   const withPersonalization=line=>personalization.length?{...line,personalization}:line;
   if(mode==='mixed'){
    return lines.map((line,n)=>{
     const selected=Number(groups[n].addOnUnits||0);
     if(!Number.isSafeInteger(selected)||selected<0||selected>line.quantity)
      throw new Error('La cantidad con fotografía no puede superar las unidades del color.');
     return withPersonalization(option&&selected?{...line,addOnUnits:selected}:line);
    });
   }
   const selected=withPhoto?Number(row.querySelector('[data-role=addon-qty]')?.value||0):0;
   if(!Number.isSafeInteger(selected)||selected<0||selected>quantity)
    throw new Error('Revisa la cantidad de fotografías: máximo '+quantity+'.');
   return lines.map(line=>withPersonalization(option&&selected?{...line,addOnUnits:selected}:line));
  }catch(e){throw new Error('Artículo '+(i+1)+': '+e.message)}
 });
 if(items.length>15)throw new Error('El pedido admite máximo 15 grupos de productos y colores.');
 const rushFee=Number(form.elements.rushFee.value);
 if(!Number.isFinite(rushFee)||rushFee<0)throw new Error('El recargo de urgencia debe ser 0 o mayor.');
 return {items,client:form.elements.client.value.trim(),date:form.elements.date.value,
  phone:form.elements.phone.value,delivery:form.elements.delivery.value,
  boleta:form.elements.boleta.value,status:form.elements.status.value,
  rushFee,urgencyNote:form.elements.urgencyNote.value,detail:form.elements.detail.value,
  payment:form.elements.payment?.value||'Pendiente',
  ...(form.elements.paidAmount?{paidAmount:form.elements.paidAmount.value,paymentNote:form.elements.paymentNote?.value||''}:{})};
}

export function renderOrderPricingForm(order,h){
 const items=Array.isArray(order.items)&&order.items.length?order.items:
  [{product:order.product,code:order.code,quantity:order.quantity,unitPrice:order.price}];
 const lines=items.map((item,i)=>{
  const label=h.esc(item.product||item.code)+' · '+h.amount(item.quantity)+' un.';
  return h.numberField('Precio por unidad · '+label,'price'+i,{
   value:item.unitPrice,min:1,step:1,required:true,full:true,
   hint:'Precio actual en el pedido. Puedes cambiarlo sin alterar el Catálogo.'
  });
 }).join('');
 return '<div class="settings-note full">Se actualizarán la venta, el saldo por cobrar, el IVA y la ganancia estimada. Los costos originales de impresión permanecerán guardados.</div>'+
 lines+
 h.numberField('Recargo por urgencia ($)','rushFee',{value:order.rushFee||0,min:0,step:1,full:true})+
 h.field('Motivo del recargo','urgencyNote','text',{value:order.urgencyNote||'',full:true})+
 '<div id="orderPricingSummary" class="form-summary full" role="status"></div>'+
 '<div class="settings-note full">Ya abonado: '+h.clp(order.paidAmount||0)+'. No podrás dejar un total menor a lo que ya cobraste.</div>'+
 h.submitFooter('Actualizar precios del pedido');
}
export function bindOrderPricingForm(form,order,h){
 const items=Array.isArray(order.items)&&order.items.length?order.items:
  [{quantity:order.quantity}];
 const draw=()=>{
  const lines=items.map((item,i)=>({quantity:item.quantity,price:num(form.elements['price'+i]?.value)||0}));
  const total=orderTotal(lines,num(form.elements.rushFee?.value)||0,order.boleta,h.ivaRate);
  const node=form.querySelector('#orderPricingSummary');
  node.innerHTML='<span>Subtotal '+h.clp(total.subtotal)+' · recargo '+h.clp(num(form.elements.rushFee?.value)||0)+'</span>'+
   '<strong>Total nuevo '+h.clp(total.gross)+' · saldo '+h.clp(total.gross-num(order.paidAmount||0))+'</strong>';
 };
 form.querySelectorAll('input').forEach(el=>el.addEventListener('input',draw));
 draw();
}
export function serializeOrderPricingForm(form,order){
 const entries=Array.isArray(order.items)&&order.items.length?order.items:
  [{quantity:order.quantity}];
 const prices=entries.map((_,i)=>num(form.elements['price'+i]?.value));
 if(prices.some(x=>!Number.isFinite(x)||x<=0))throw new Error('Todos los precios unitarios deben ser mayores que cero.');
 const rushFee=num(form.elements.rushFee.value);
 if(!Number.isFinite(rushFee)||rushFee<0)throw new Error('Recargo inválido.');
 return {prices,rushFee,urgencyNote:form.elements.urgencyNote.value};
}
