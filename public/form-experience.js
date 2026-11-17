// Interacciones de formularios reutilizables y accesibles.
// Lo opcional se oculta y se deshabilita: los campos no se guardan por accidente.
const controlFields=section=>[...section.querySelectorAll('.product-section-fields input,.product-section-fields select,.product-section-fields textarea')];
export function bindOptionalSection(section,{label,enabled=false}={}){
 if(!section)return null;
 const title=section.querySelector('.product-section-heading');
 const body=section.querySelector('.product-section-fields');
 if(!title||!body)return null;
 section.classList.add('product-optional-section');
 const toggle=document.createElement('label');
 toggle.className='product-section-choice';
 const input=document.createElement('input');input.type='checkbox';input.checked=Boolean(enabled);
 const span=document.createElement('span');span.textContent=label||'Activar opción';
 toggle.append(input,span);
 title.append(toggle);
 const setOn=on=>{
  body.hidden=!on;
  controlFields(section).forEach(el=>{el.disabled=!on});
  section.classList.toggle('is-enabled',on);
 };
 input.addEventListener('change',()=>setOn(input.checked));
 setOn(input.checked);
 return input;
}
export function bindRecipeParts(section){
 if(!section)return null;
 const rows=[...section.querySelectorAll('.product-recipe-row')];
 if(rows.length<2)return null;
 const toolbar=document.createElement('div');toolbar.className='product-recipe-actions';
 const more=document.createElement('button');more.type='button';more.className='button small light';
 more.textContent='+ Agregar otra parte';
 const less=document.createElement('button');less.type='button';less.className='button small light';
 less.textContent='Quitar última parte';
 toolbar.append(more,less);section.append(toolbar);
 let count=Math.max(1,...rows.map((row,i)=>{
  const color=row.querySelector('select[name^="color"]')?.value;
  const grams=row.querySelector('input[name^="grams"]')?.value;
  return color||Number(grams)>0?i+1:0;
 }));
 const sync=()=>{
  rows.forEach((row,i)=>{
   row.hidden=i>=count;
   row.querySelectorAll('input,select').forEach(el=>{el.disabled=i>=count});
  });
  more.hidden=count>=rows.length;
  less.hidden=count<=1;
 };
 more.addEventListener('click',()=>{
  if(count>=rows.length)return;
  count++;sync();
  rows[count-1].querySelector('select')?.focus();
 });
 less.addEventListener('click',()=>{
  if(count<=1)return;
  const row=rows[count-1];
  row.querySelectorAll('input,select').forEach(el=>{
   el.value='';
   el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  count--;sync();
 });
 sync();
 return {getActiveCount:()=>count};
}
/** Los errores de validación HTML se anuncian junto al primer campo afectado. */
export function bindFormValidation(form){
 if(!form)return;
 form.addEventListener('invalid',event=>{
  const input=event.target;
  if(!input?.closest)return;
  input.setAttribute('aria-invalid','true');
  const group=input.closest('.field');
  if(group)group.classList.add('field-invalid');
 },true);
 form.addEventListener('input',event=>{
  const input=event.target;
  if(input?.checkValidity?.()){
   input.removeAttribute('aria-invalid');
   input.closest('.field')?.classList.remove('field-invalid');
  }
 });
}
