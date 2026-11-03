// Asistente de pedidos: campos progresivos, resumen vivo y borradores por pestaña.
// El borrador solo existe en sessionStorage del navegador actual.
const KEY='impresionart3d_order_draft_v1';
export function clearOrderDraft(){try{sessionStorage.removeItem(KEY)}catch{}}
export function saveOrderDraft(form){
 if(!form||form.dataset.kind!=='order')return;
 const data={};
 for(const el of form.elements){
  if(!el.name||el.type==='submit'||el.type==='file')continue;
  data[el.name]=el.type==='checkbox'?el.checked:el.value;
 }
 try{sessionStorage.setItem(KEY,JSON.stringify({time:Date.now(),data}))}catch{}
}
function restore(form,ctx){
 if(ctx.quotePreset)return;
 try{
  const stored=JSON.parse(sessionStorage.getItem(KEY)||'null');
  if(!stored?.data||Date.now()-stored.time>86400000)return;
  if(stored.data.baseCode&&form.elements.baseCode){
    form.elements.baseCode.value=stored.data.baseCode;
    ctx.variantSelectForForm(form);
  }
  for(const [name,value] of Object.entries(stored.data)){
   const el=form.elements[name];
   if(!el||el.type==='hidden'||el.type==='file')continue;
   if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===value))continue;
   if(el.type==='checkbox')el.checked=Boolean(value);else el.value=value;
  }
 }catch{}
}
export function updateOrderSummary(form,ctx){
 const {state,clp,amount,esc,percentage}=ctx;
 if(!form)return;
 const p=state.products.find(x=>x.code===form.elements.code?.value);
 if(!p)return;
 const qty=Math.max(0,Number(form.elements.quantity?.value)||0);
 const parts=[0,1,2].map(i=>({
   color:form.elements['color'+(i+1)]?.value||p.colors[i]?.color||'',grams:Number(p.colors[i]?.grams)||0
 })).filter(x=>x.grams>0);
 const filamentUnit=parts.reduce((sum,x)=>sum+x.grams*(state.inventory.find(i=>i.color===x.color)?.costPerGram||0),0);
 const missingPrices=parts.filter(x=>!(state.inventory.find(i=>i.color===x.color)?.costPerGram>0));
 const otherUnit=Math.max(0,(Number(p.unitCost)||0)-(Number(p.filamentCost)||0));
 const pack=state.packaging?.items?.find(x=>x.code===form.elements.packCode?.value);
 const packQty=Math.max(0,Number(form.elements.packQty?.value)||0);
 const extraPackaging=(pack?.unitCost||0)*packQty;
 const cost=(filamentUnit+otherUnit)*qty+extraPackaging;
 const gross=qty*(Number(form.elements.price?.value)||0);
 const net=form.elements.boleta?.value==='Sí'?gross/(1+(state.settings?.iva||.19)):gross;
 const profit=net-cost,margin=net?profit/net:0;
 const insufficient=parts.filter(x=>x.grams*qty>(state.inventory.find(i=>i.color===x.color)?.available||0));
 const needPacking=packQty>(pack?.available||0);
 const node=form.querySelector('#orderSummary');
 if(node){
  node.innerHTML='<span>Vista previa · '+amount(parts.reduce((sum,x)=>sum+x.grams*qty,0))+' g</span>'+
  '<strong>'+clp(gross)+' venta · '+clp(cost)+' costo · '+clp(profit)+' ganancia ('+percentage(margin)+')</strong>'+
  (missingPrices.length?'<small class="neg">Falta el precio de algunos colores; revisa el costo antes de guardar.</small>':'')+
  (insufficient.length?'<small class="neg">Stock insuficiente: '+esc(insufficient.map(x=>x.color).join(', '))+'</small>':'')+
  (needPacking?'<small class="neg">No hay suficiente empaque para este pedido.</small>':'');
 }
}
export function enhanceOrderWizard(form,ctx){
 if(!form)return;const grid=form.querySelector('.form-grid');if(!grid)return;
 const sets=[
  ['baseCode','code','quantity','color1','color2','color3'],
  ['client','date','phone','delivery','detail'],
  ['price','boleta','payment','status','packCode','packQty']
 ];
 const current=[...grid.children];
 const steps=sets.map((_,i)=>{
  const el=document.createElement('section');el.className='wizard-step';el.dataset.step=String(i);grid.append(el);return el;
 });
 for(const node of current){
  const name=node.matches('[name]')?node.name:node.querySelector('[name]')?.name;
  const i=sets.findIndex(group=>group.includes(name));
  steps[i<0?2:i].append(node);
 }
 const progress=document.createElement('div');progress.className='wizard-progress';
 progress.innerHTML='<span>1 · Producto</span><span>2 · Cliente</span><span>3 · Confirmar</span>';
 grid.before(progress);
 const pack=(ctx.state.packaging?.items||[]).filter(x=>x.active);
 if(pack.length){
  steps[2].insertAdjacentHTML('afterbegin',
   ctx.field('Bolsa o caja (opcional)','packCode','select',{optionsList:pack.map(x=>({value:x.code,label:x.name+' · '+ctx.clp(x.unitCost)+'/unidad'}))})+
   ctx.numberField('Cantidad de empaques en el pedido','packQty',{value:0,min:0,step:1}));
 }else{
  steps[2].insertAdjacentHTML('afterbegin','<div class="settings-note full">Aún no tienes empaques. <button type="button" class="button small" data-create-pack>Crear mi primer empaque</button></div>');
 }
 if(ctx.quotePreset?.packaging?.length && form.elements.packCode){const first=ctx.quotePreset.packaging[0];if([...form.elements.packCode.options].some(x=>x.value===first.code)){form.elements.packCode.value=first.code;form.elements.packQty.value=first.quantity||0;}}
 const footer=steps[2].querySelector('.form-foot');
 const err=steps[2].querySelector('#modalError');
 if(footer)grid.append(footer);
 if(err)grid.append(err);
 const back=document.createElement('button'),next=document.createElement('button');
 back.type='button';back.className='button';back.textContent='Atrás';
 next.type='button';next.className='button primary';next.textContent='Siguiente';
 if(footer){footer.prepend(next);footer.prepend(back);}
 let step=0;
 const draw=()=>{
  form.dataset.wizardStep=String(step);
  steps.forEach((el,i)=>{el.hidden=i!==step});
  progress.querySelectorAll('span').forEach((el,i)=>el.classList.toggle('active',i===step));
  back.hidden=step===0;next.hidden=step===2;
  const submit=footer?.querySelector('[type=submit]');
  if(submit)submit.hidden=step!==2;
  updateOrderSummary(form,ctx);
 };
 const validate=i=>{
  for(const el of steps[i].querySelectorAll('input:required,select:required,textarea:required')){
   if(el.disabled)continue;
   if(!el.checkValidity()){el.reportValidity();return false}
  }
  return true;
 };
 next.addEventListener('click',()=>{if(validate(step)){saveOrderDraft(form);step=Math.min(2,step+1);draw()}});
 back.addEventListener('click',()=>{step=Math.max(0,step-1);draw()});
 form.addEventListener('submit',e=>{
  for(let i=0;i<steps.length;i++)if(!validate(i)){
   e.preventDefault();e.stopImmediatePropagation();step=i;draw();return;
  }
 },true);
 grid.querySelector('[data-create-pack]')?.addEventListener('click',()=>{
  saveOrderDraft(form);ctx.openModal('packaging-item',{returnTo:'order'});
 });
 const client=form.elements.client;
 if(client){
  const dl=document.createElement('datalist');dl.id='clientSuggestions';
  dl.innerHTML=(ctx.state.insights?.customers||[]).map(c=>'<option value="'+ctx.esc(c.name)+'"></option>').join('');
  form.append(dl);client.setAttribute('list',dl.id);
  client.addEventListener('change',()=>{
   const found=(ctx.state.insights?.customers||[]).find(c=>c.name.toLowerCase()===client.value.trim().toLowerCase());
   if(found&&form.elements.phone&&!form.elements.phone.value)form.elements.phone.value=found.phone||'';
  });
 }
 restore(form,ctx);
 form.querySelectorAll('input,select,textarea').forEach(el=>el.addEventListener('change',()=>saveOrderDraft(form)));
 draw();
}
