// Asistente para que la persona agrupe múltiples productos ya existentes
// en una sola transacción. No crea nuevos SKU ni elimina registros.
const available=state=>(state.products||[]).filter(p=>!p.isVariant&&p.active!==false&&!p.archivedAt);
const palette=p=>JSON.stringify([...(p.allowedColors||[])].sort());
const normalize=s=>String(s||'').trim();
export function guessHeightCm(product){
 if(Number(product?.sizeCm)>0)return Number(product.sizeCm);
 const text=[product?.dimensions,product?.name].filter(Boolean).join(' ');
 const m=text.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm)\b/i);
 return m?Number(m[1].replace(',','.'))/(m[2].toLowerCase()==='mm'?10:1):'';
}
export function sizeGroupEligible(state,base){
 if(!base)return [];
 const products=available(state),existing=(state.products||[]);
 return products.filter(p=>p.code!==base.code&&p.category===base.category&&
  palette(p)===palette(base)&&
  !existing.some(v=>v.isVariant&&v.baseCode===p.code));
}
export function sizeGroupWizardMarkup(state,{esc,field,numberField,submitFooter}){
 const products=available(state);
 return `<div class="size-wizard-intro full">
   <strong>Une diferentes tamaños de un mismo diseño</strong>
   <p>Conservarás la foto, código, gramos, precio y tiempo de cada producto. No se eliminará ningún pedido anterior.</p></div>
   ${field('Producto que quedará como principal','baseCode','select',{
    required:true,full:true,optionsList:products.map(p=>({value:p.code,label:p.name+' · '+p.code}))
   })}
   ${field('Nombre que tendrá el producto agrupado','groupName','text',{
    required:true,full:true,placeholder:'Ej. Virgen, Estrella navideña, Cristo'
   })}
   ${numberField('Tamaño del producto principal (cm)','baseSizeCm',{required:true,min:0.01,max:200,step:0.01})}
   <section class="size-wizard-sources full"><h3>Productos que quieres añadir como otros tamaños</h3>
    <p>Marca uno o varios productos de la misma categoría y con la misma paleta de colores.</p>
    <div id="sizeWizardCandidates" class="size-wizard-candidates"></div>
   </section>
   <p class="size-wizard-note full">Solo agrupa productos que sean realmente el mismo diseño. Cada tamaño mantendrá su costo y su fotografía. La suma de ventas no cambiará.</p>
   ${submitFooter('Agrupar productos por tamaño')}`;
}
export function bindSizeGroupWizard(form,state,esc){
 const input=form.elements.baseCode,name=form.elements.groupName,size=form.elements.baseSizeCm;
 const list=form.querySelector('#sizeWizardCandidates');
 if(!input||!list)return;
 const products=available(state);
 function refresh(){
  const base=products.find(p=>p.code===input.value);
  list.innerHTML='';
  if(!base)return;
  name.value=base.sizeVariantGroup?base.name:base.name.replace(/\s+\d+(?:[.,]\d+)?\s*(?:cm|mm)\s*$/i,'');
  size.value=guessHeightCm(base);
  const eligible=sizeGroupEligible(state,base);
  if(!eligible.length){
   list.innerHTML='<p class="size-wizard-empty">No hay otros productos compatibles en esta categoría. Puedes crear otro tamaño desde la ficha del producto.</p>';
   return;
  }
  for(const p of eligible){
   const row=document.createElement('label');
   row.className='size-wizard-candidate';
   row.innerHTML=`<span class="size-wizard-option"><input type="checkbox" data-size-source value="${esc(p.code)}">
     <span><strong>${esc(p.name)}</strong><small>Código: ${esc(p.code)} · ${esc(p.category||'Sin categoría')}</small></span></span>
     <span class="size-wizard-measure"><span>Altura (cm)</span>
       <input type="number" data-size-measure min="0.01" max="200" step="0.01" value="${esc(guessHeightCm(p))}"></span>`;
   list.append(row);
  }
 }
 input.addEventListener('change',refresh);
 refresh();
}
export function readSizeGroupWizard(form){
 const baseCode=normalize(form.elements.baseCode.value);
 const groupName=normalize(form.elements.groupName.value);
 const baseSizeCm=Number(form.elements.baseSizeCm.value);
 const sources=[...form.querySelectorAll('[data-size-source]:checked')].map(input=>({
  code:input.value,sizeCm:Number(input.closest('.size-wizard-candidate').querySelector('[data-size-measure]').value)
 }));
 if(!baseCode||!groupName)throw new Error('Completa el producto principal y el nombre del grupo.');
 if(!sources.length)throw new Error('Marca al menos un producto para agregar al grupo.');
 if(sources.length>20)throw new Error('Selecciona un máximo de 20 productos.');
 if(!Number.isFinite(baseSizeCm)||baseSizeCm<=0||
    sources.some(x=>!Number.isFinite(x.sizeCm)||x.sizeCm<=0))
  throw new Error('Cada producto debe tener un tamaño válido en centímetros.');
 return {baseCode,groupName,baseSizeCm,sources};
}
