// Asistente de pedido sobre el mismo formulario y los mismos controles existentes.
// No elimina campos ni recalcula importes: solo organiza la navegación visual.
export const ORDER_FLOW_STEPS=[
 {name:'Productos',help:'Artículos, variantes, cantidades y colores'},
 {name:'Cliente',help:'Datos de contacto y fecha comprometida'},
 {name:'Confirmación',help:'Precio, personalización y resumen final'}
];
export function enhanceMultiOrderStepper(form){
 if(!form||form.querySelector('.order-flow-steps'))return;
 const steps=[...form.querySelectorAll('.order-products-section,.order-customer-section,.order-total-section')];
 if(steps.length!==3)return;
 const grid=form.querySelector('.form-grid'),footer=grid?.querySelector('.form-foot');
 if(!grid||!footer)return;
 const header=document.createElement('div');
 header.className='order-flow-steps full';
 header.setAttribute('aria-label','Etapas del pedido');
 header.innerHTML=ORDER_FLOW_STEPS.map((s,i)=>'<button type="button" data-order-step="'+i+'" aria-label="Ir a '+s.name+'"><span class="order-flow-index">'+(i+1)+'</span><span class="order-flow-title">'+s.name+'</span></button>').join('');
 grid.insertBefore(header,steps[0]);
 const nav=document.createElement('div');
 nav.className='order-flow-actions full';
 nav.innerHTML='<button type="button" class="button light" data-flow-back>Anterior</button>'+
  '<span class="order-flow-caption" role="status"></span>'+
  '<button type="button" class="button primary" data-flow-next>Continuar</button>';
 grid.insertBefore(nav,footer);
 let step=0;
 const validStep=index=>{
  const elements=[...steps[index].querySelectorAll('input,select,textarea')].filter(x=>!x.disabled&&x.willValidate);
  const invalid=elements.find(x=>!x.checkValidity());
  if(invalid){steps[index].hidden=false;invalid.reportValidity();return false}
  return true;
 };
 const render=()=>{
  steps.forEach((node,i)=>{node.hidden=i!==step;node.setAttribute('aria-hidden',String(i!==step))});
  header.querySelectorAll('[data-order-step]').forEach((b,i)=>{
   b.classList.toggle('active',i===step);
   b.classList.toggle('completed',i<step);
   b.setAttribute('aria-current',i===step?'step':'false');
   b.disabled=i>step;
  });
  footer.hidden=step!==2;
  nav.querySelector('[data-flow-back]').hidden=step===0;
  nav.querySelector('[data-flow-next]').hidden=step===2;
  nav.querySelector('.order-flow-caption').textContent='Paso '+(step+1)+' de 3 · '+ORDER_FLOW_STEPS[step].help;
 };
 const go=index=>{
  if(index>step&&step<2&&!validStep(step))return;
  step=Math.max(0,Math.min(2,index));render();
  header.scrollIntoView?.({behavior:'smooth',block:'nearest'});
 };
 header.addEventListener('click',event=>{
  const button=event.target.closest('[data-order-step]');
  if(button&&!button.disabled)go(Number(button.dataset.orderStep));
 });
 nav.querySelector('[data-flow-back]').addEventListener('click',()=>go(step-1));
 nav.querySelector('[data-flow-next]').addEventListener('click',()=>go(step+1));
 form.addEventListener('submit',event=>{
  if(step<2){event.preventDefault();event.stopImmediatePropagation();go(step+1)}
 },true);
 render();
 return {get step(){return step},go};
}
