// Formularios de pedidos con múltiples productos y precios acordados.
// El Catálogo solo aporta valores predeterminados; los pedidos guardan el precio real.
import {selectableColorsFor} from './color-options.js';
const num=value=>Number(value);
const money=value=>Math.round((num(value)+Number.EPSILON)*100)/100;
export function orderTotal(lines,rushFee=0,boleta='No',ivaRate=.19){
 const subtotal=money(lines.reduce((sum,p)=>sum+num(p.quantity)*num(p.price??p.unitPrice),0));
 const gross=money(subtotal+num(rushFee));
 const vat=boleta==='Sí'?money(gross*ivaRate/(1+ivaRate)):0;
 return {subtotal,gross,vat,net:money(gross-vat)};
}

export function renderMultiOrderForm(state,preset={},h){
 const f=h.field,n=h.numberField,button=h.submitFooter,phone=String(preset?.phone||'');
 return '<div class="form-section-title full">Productos del pedido</div>'+
  '<div id="multiOrderLines" class="full multi-order-lines"></div>'+
  '<div class="full"><button type="button" class="button" id="multiAddLine">+ Agregar otro producto</button>'+
  '<p class="hint">Puedes agregar distintos productos. Si varias unidades del mismo artículo llevan colores diferentes, utiliza «Distribuir entre colores» dentro de ese artículo. El Catálogo no se modifica.</p></div>'+
  '<div class="form-section-title full">Cliente y entrega</div>'+
  f('Nombre del cliente','client','text',{required:true,value:preset?.client||'',full:true})+
  f('Fecha del pedido','date','date',{required:true,value:h.today(),full:true})+
  f('WhatsApp (opcional)','phone','tel',{value:phone,placeholder:'56912345678'})+
  f('Entrega acordada','delivery','date',{value:preset?.delivery||''})+
  f('Boleta','boleta','select',{value:preset?.boleta||'No',optionsList:['No','Sí']})+
  f('Estado del pedido','status','select',{value:'Por hacer',optionsList:['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado']})+
  '<div class="form-section-title full">Precio final</div>'+
  n('Recargo por urgencia ($)','rushFee',{value:0,min:0,step:1,full:true,hint:'Opcional. Se suma una sola vez al pedido completo, no a cada unidad.'})+
  f('Motivo del recargo (opcional)','urgencyNote','text',{full:true,placeholder:'Ej. entrega el mismo día'})+
  f('Observaciones','detail','textarea',{value:preset?.detail||'',full:true,placeholder:'Personalizaciones, indicaciones, etc.'})+
  '<div id="multiOrderSummary" class="form-summary full" role="status">Calculando total…</div>'+
  '<div class="settings-note full">El precio acordado queda registrado en este pedido. Cambiarlo no modifica el precio del Catálogo ni ventas anteriores.</div>'+
  button('Guardar pedido completo');
}

export function bindMultiOrderForm(form,state,preset={},h){
 const products=(state.products||[]).filter(p=>p.active!==false&&!p.archivedAt);
 const all=products.filter(p=>!p.isVariant||products.some(b=>b.code===p.baseCode));
 const mount=form.querySelector('#multiOrderLines'),add=form.querySelector('#multiAddLine');
 const maxLines=15,esc=h.esc,clp=h.clp,amount=h.amount;
 const codes=all.map(p=>'<option value="'+esc(p.code)+'">'+esc(p.isVariant?(p.name+' · '+(p.variantLabel||'Variante')):p.name)+'</option>').join('');
 const inputMarkup=(role,label,value,min,step)=>
  '<label class="field"><span>'+label+'</span><input data-role="'+role+'" type="number" required min="'+min+'" step="'+step+'" value="'+esc(value)+'"></label>';
 const getProduct=row=>all.find(p=>p.code===row.querySelector('[data-role=code]')?.value);
 function updateColors(row,requested=[]){
  const p=getProduct(row),holder=row.querySelector('.multi-order-colors');
  const inputs=(p?.colors||[]).filter(x=>num(x.grams)>0).map((x,i)=>{
   const choices=selectableColorsFor(p,state.products,state.inventory);
   // Para recetas fijas, el selector se muestra bloqueado con los colores correctos.
   const preferred=requested[i]||x.color;
   const selected=choices.includes(preferred)?preferred:choices[0]||x.color;
   return '<label class="field"><span>Color '+(i+1)+' · '+amount(x.grams)+' g/un.</span><select data-color-index="'+i+'" '+(p?.variantMode==='FIJA'?'disabled':'')+'>'+
      choices.map(c=>'<option value="'+esc(c)+'" '+(c===selected?'selected':'')+'>'+esc(c)+'</option>').join('')+
      '</select></label>';
  });
  holder.innerHTML=inputs.join('')||'<small>Este producto no tiene colores configurados.</small>';
  const canSplit=p?.variantMode!=='FIJA'&&(p?.colors||[]).filter(x=>num(x.grams)>0).length===1;
  const mode=row.querySelector('[data-role=color-mode]'),modeArea=row.querySelector('.multi-order-mode');
  modeArea.hidden=!canSplit;
  if(!canSplit)mode.value='same';
  updateSplitMode(row);
  row.querySelector('.multi-order-reference').textContent='Catálogo: '+clp(p?.price||0)+' por unidad';
 }
 function splitChoices(row){
  const product=getProduct(row);
  return selectableColorsFor(product,state.products,state.inventory);
 }
 function appendSplitRow(row,presetColor='',presetQty=1){
  const holder=row.querySelector('.multi-color-entries'),choices=splitChoices(row);
  if(!choices.length||holder.children.length>=15)return;
  const child=document.createElement('div');
  child.className='multi-color-entry';
  child.innerHTML='<label class="field"><span>Color de la esfera</span><select data-role="split-color">'+
   choices.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+
   '</select></label>'+
   '<label class="field"><span>Unidades</span><input type="number" data-role="split-qty" required min="1" step="1" value="'+esc(presetQty)+'"></label>'+
   '<button class="button small" type="button" data-remove-color aria-label="Quitar este color">Quitar</button>';
  holder.append(child);
  child.querySelector('[data-role=split-color]').value=choices.includes(presetColor)?presetColor:choices[Math.min(holder.children.length-1,choices.length-1)];
  child.querySelector('[data-remove-color]').addEventListener('click',()=>{if(holder.children.length>1)child.remove();updateSplitCounter(row);summary()});
  child.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',()=>{updateSplitCounter(row);summary()}));
  updateSplitCounter(row);
 }
 function updateSplitCounter(row){
  const holder=row.querySelector('.multi-color-entries');
  const total=[...holder.querySelectorAll('[data-role=split-qty]')].reduce((sum,e)=>sum+(Number(e.value)||0),0);
  const expected=Number(row.querySelector('[data-role=quantity]').value)||0;
  const summaryNode=row.querySelector('.multi-color-counter');
  summaryNode.textContent=total+' de '+expected+' unidades distribuidas'+(total===expected?' ✓':' · faltan '+Math.max(0,expected-total));
  summaryNode.classList.toggle('neg',total!==expected);
 }
 function updateSplitMode(row){
  const mixed=row.querySelector('[data-role=color-mode]').value==='mixed';
  const split=row.querySelector('.multi-color-distribution');
  split.hidden=!mixed;
  row.querySelector('.multi-order-colors').hidden=mixed;
  if(mixed&&!row.querySelector('.multi-color-entries').children.length){
   const total=Number(row.querySelector('[data-role=quantity]').value)||1;
   const choices=splitChoices(row);
   appendSplitRow(row,choices[0],Math.max(1,total));
  }
  row.querySelectorAll('.multi-color-distribution input,.multi-color-distribution select')
   .forEach(el=>{el.disabled=!mixed});
  updateSplitCounter(row);
 }
 function summary(){
  const lines=[...mount.querySelectorAll('.multi-order-line')].map(row=>({
   quantity:num(row.querySelector('[data-role=quantity]')?.value)||0,
   price:num(row.querySelector('[data-role=price]')?.value)||0,
   product:getProduct(row)
  }));
  const extra=num(form.elements.rushFee?.value)||0;
  const total=orderTotal(lines,extra,form.elements.boleta?.value,state.settings?.iva||.19);
  const cost=money(lines.reduce((sum,l)=>sum+num(l.product?.unitCost)*l.quantity,0));
  const approx=money(total.net-cost);
  const node=form.querySelector('#multiOrderSummary');
  node.innerHTML='<span>Artículos '+lines.length+' · productos '+clp(total.subtotal)+' · urgencia '+clp(extra)+'</span>'+
   '<strong>Total '+clp(total.gross)+' · costo estimado '+clp(cost)+' · margen referencial '+clp(approx)+'</strong>';
  add.disabled=lines.length>=maxLines;
 }
 function createLine(presetLine={}){
  if(mount.children.length>=maxLines)return;
  const preferred=all.find(p=>p.code===presetLine.code)||all[0];
  if(!preferred)return;
  const row=document.createElement('section');
  row.className='card multi-order-line';row.style.padding='14px';row.style.marginBottom='12px';
  row.innerHTML='<div class="section-head"><h3 class="multi-order-number">Producto</h3>'+
    '<button type="button" class="button small danger" data-remove-order-line>Quitar</button></div>'+
    '<label class="field full"><span>Producto o variante</span><select data-role="code" required>'+codes+'</select></label>'+
    '<div class="multi-order-pair">'+
     inputMarkup('quantity','Cantidad',presetLine.quantity||1,1,1)+
     inputMarkup('price','Precio acordado por unidad ($)',presetLine.unitPrice??preferred.price,1,1)+
    '</div><p class="hint multi-order-reference"></p>'+
    '<div class="multi-order-mode"><label class="field full"><span>¿Cómo quieres distribuir los colores?</span><select data-role="color-mode">'+
      '<option value="same">Todas las unidades del mismo color</option>'+
      '<option value="mixed">Distintos colores dentro de esta cantidad</option></select></label></div>'+
    '<div class="multi-order-colors multi-order-pair"></div>'+
    '<div class="multi-color-distribution" hidden><div class="multi-color-entries"></div>'+
      '<button type="button" class="button small" data-add-color>+ Agregar color</button>'+
      '<small class="multi-color-counter"></small>'+
      '<p class="hint">Ejemplo: 3 unidades = 1 roja + 1 amarilla + 1 blanca.</p>'+
    '</div>';
  mount.append(row);
  row.querySelector('[data-role=code]').value=preferred.code;
  updateColors(row,(presetLine.colors||[]).map(x=>typeof x==='string'?x:x.color));
  row.querySelector('[data-role=code]').addEventListener('change',()=>{
   const p=getProduct(row);
   row.querySelector('[data-role=price]').value=p?.price||0;
   updateColors(row);summary();
  });
  row.querySelectorAll('[data-role=price],[data-role=quantity]').forEach(el=>el.addEventListener('input',()=>{updateSplitCounter(row);summary()}));
  row.querySelector('[data-role=color-mode]').addEventListener('change',()=>{updateSplitMode(row);summary()});
  row.querySelector('[data-add-color]').addEventListener('click',()=>{
   const first=[...row.querySelectorAll('[data-role=split-qty]')].find(el=>Number(el.value)>1);
   if(first)first.value=Number(first.value)-1;
   appendSplitRow(row,'',1);summary();
  });
  row.querySelector('[data-role=code]').addEventListener('change',()=>{
   row.querySelector('[data-role=color-mode]').value='same';
   row.querySelector('.multi-color-entries').innerHTML='';
   updateSplitMode(row);summary();
  });
  row.querySelector('[data-remove-order-line]').addEventListener('click',()=>{
   if(mount.children.length===1)return;
   row.remove();numberLines();summary();
  });
  numberLines();summary();
 }
 function numberLines(){
  [...mount.children].forEach((r,i)=>{
   r.querySelector('.multi-order-number').textContent='Producto '+(i+1);
   r.querySelector('[data-remove-order-line]').disabled=mount.children.length===1;
  });
 }
 add.addEventListener('click',()=>createLine());
 const entries=preset?.items?.length?preset.items:preset?.code?[preset]:[{}];
 entries.slice(0,maxLines).forEach(createLine);
 const customer=form.elements.client;
 const dl=document.createElement('datalist');dl.id='multiCustomerSuggestions';
 dl.innerHTML=(state.insights?.customers||[]).map(c=>'<option value="'+esc(c.name)+'"></option>').join('');
 form.append(dl);customer.setAttribute('list',dl.id);
 customer.addEventListener('change',()=>{
  const found=(state.insights?.customers||[]).find(x=>x.name.toLowerCase()===customer.value.trim().toLowerCase());
  if(found&&form.elements.phone&&!form.elements.phone.value)form.elements.phone.value=found.phone||'';
 });
 ['rushFee','boleta'].forEach(name=>form.elements[name]?.addEventListener('input',summary));
 summary();
}

export function serializeMultiOrderForm(form){
 const rows=[...form.querySelectorAll('.multi-order-line')];
 if(!rows.length||rows.length>15)throw new Error('Agrega entre 1 y 15 productos.');
 const items=rows.flatMap((row,i)=>{
  const code=row.querySelector('[data-role=code]')?.value;
  const quantity=num(row.querySelector('[data-role=quantity]')?.value);
  const price=num(row.querySelector('[data-role=price]')?.value);
  if(!code||!Number.isSafeInteger(quantity)||quantity<1||!Number.isFinite(price)||price<=0)
   throw new Error('Revisa el producto, cantidad y precio del artículo '+(i+1)+'.');
  if(row.querySelector('[data-role=color-mode]').value==='mixed'){
   const splits=[...row.querySelectorAll('.multi-color-entry')].map(child=>({
    code,price,quantity:num(child.querySelector('[data-role=split-qty]').value),
    colors:[child.querySelector('[data-role=split-color]').value]
   }));
   if(splits.length<1||splits.some(x=>!x.colors[0]||!Number.isSafeInteger(x.quantity)||x.quantity<1))
    throw new Error('Indica un color y cantidad válida para cada grupo del artículo '+(i+1)+'.');
   if(new Set(splits.map(x=>x.colors[0])).size!==splits.length)
    throw new Error('No repitas un color en la distribución del artículo '+(i+1)+'.');
   if(splits.reduce((sum,x)=>sum+x.quantity,0)!==quantity)
    throw new Error('Los colores del artículo '+(i+1)+' deben sumar exactamente '+quantity+' unidades.');
   return splits;
  }
  return [{code,quantity,price,
   colors:[...row.querySelectorAll('[data-color-index]')].map(x=>x.value)}];
 });
 if(items.length>15)throw new Error('El pedido admite como máximo 15 combinaciones de productos y colores.');
 const rushFee=num(form.elements.rushFee.value);
 if(!Number.isFinite(rushFee)||rushFee<0)throw new Error('El recargo de urgencia debe ser 0 o mayor.');
 return {items,client:form.elements.client.value.trim(),date:form.elements.date.value,
  phone:form.elements.phone.value,delivery:form.elements.delivery.value,
  boleta:form.elements.boleta.value,status:form.elements.status.value,
  rushFee,urgencyNote:form.elements.urgencyNote.value,detail:form.elements.detail.value,
  payment:'Pendiente'};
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
