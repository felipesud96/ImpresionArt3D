// Vitrina pública. Solo consulta /api/public/catalog, nunca /api/state.
import {openCustomOrder} from './custom-order-dialog.js';
const $=selector=>document.querySelector(selector);
const money=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(Number(n)||0);
const card=(p,phone)=>{
 const article=document.createElement('article');article.className='product-card';
 const picture=document.createElement('div');picture.className='product-picture';
 if(p.imageUrl){
  const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt='Fotografía de '+p.name;img.src=p.imageUrl;picture.append(img);
 }else{
  const placeholder=document.createElement('span');placeholder.className='placeholder';placeholder.textContent='✦';picture.append(placeholder);
 }
 const category=document.createElement('span');category.className='category-badge';category.textContent=p.category||'Diseño personalizado';picture.append(category);
 const body=document.createElement('div');body.className='product-body';
 const h2=document.createElement('h2');h2.textContent=p.name;body.append(h2);
 if(p.description){const desc=document.createElement('p');desc.className='product-desc';desc.textContent=p.description;body.append(desc)}
 const price=document.createElement('div');price.className='price';
 price.append(document.createTextNode((p.variants?.length||0)>1?'Desde '+money(p.price):money(p.price)));
 const note=document.createElement('small');note.textContent=' · valor referencial';price.append(note);body.append(price);
 const section=document.createElement('div');section.className='product-options';
 let chosen=p.variants?.[0]||null;
 if(p.variants?.length>1){
  const label=document.createElement('label');label.textContent='Elige el modelo o tamaño';
  const select=document.createElement('select');select.setAttribute('aria-label','Modelo de '+p.name);
  for(const v of p.variants){
   const option=document.createElement('option');option.value=v.code;option.textContent=v.label+' · '+money(v.price);select.append(option);
  }
  label.append(select);section.append(label);
  select.addEventListener('change',()=>{chosen=p.variants.find(v=>v.code===select.value)||p.variants[0];renderColors();refreshLink()});
 }
 const colors=document.createElement('div');colors.className='colors';section.append(colors);
 const renderColors=()=>{
  colors.replaceChildren();
  for(const c of (chosen?.colors||[])){
   const chip=document.createElement('span');chip.className='color';chip.textContent=c;colors.append(chip);
  }
 };
 renderColors();
 if(p.hasOptions){const opt=document.createElement('p');opt.className='option-note';opt.textContent='Opción disponible: '+(p.optionLabel||'Complemento personalizado');section.append(opt)}
 body.append(section);
 const ask=document.createElement('a');ask.className='ask';ask.target='_blank';ask.rel='noopener noreferrer';
 const refreshLink=()=>{
  if(phone){
   const model=chosen?.label||'Principal';
   const msg='¡Hola! Me interesa '+p.name+' ('+model+', código '+(chosen?.code||p.code)+'). ¿Qué colores y opciones tienen disponibles?';
   ask.href='https://wa.me/'+phone+'?text='+encodeURIComponent(msg);
   ask.textContent='Consultar por WhatsApp';ask.classList.remove('offline');
  }else{
   ask.removeAttribute('href');ask.removeAttribute('target');ask.textContent='Consulta el precio y disponibilidad';ask.classList.add('offline');
  }
 };
 refreshLink();
 if(p.custom){
  const order=document.createElement('button');order.type='button';order.className='ask order';order.textContent='Personalizar con tu nombre y pedir';
  order.addEventListener('click',()=>openCustomOrder(p,chosen||p.variants[0],{phone}));
  body.append(order);ask.classList.add('secondary');
 }
 body.append(ask);article.append(picture,body);return article;
};
let products=[],phone='';
const draw=()=>{
 const term=String($('#search').value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const category=$('#category').value;
 const filtered=products.filter(p=>(!category||p.category===category)&&
  [p.name,p.category,p.code,...(p.variants||[]).map(v=>v.label)].join(' ').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(term));
 const root=$('#products');root.replaceChildren();
 for(const p of filtered)root.append(card(p,phone));
 if(!filtered.length){const empty=document.createElement('p');empty.className='empty';
  empty.textContent=products.length?'No encontramos productos con esos filtros. Prueba otra búsqueda.':
   'Todavía no hay productos publicados. Pronto tendremos novedades.';root.append(empty);}
 $('#count').textContent=filtered.length+' '+(filtered.length===1?'producto':'productos');
};
try{
 const response=await fetch('/api/public/catalog',{cache:'no-store',credentials:'omit'});
 if(!response.ok)throw Error('No se pudo cargar el catálogo.');
 const result=await response.json();
 products=Array.isArray(result.items)?result.items:[];
 const deepCode=new URL(location.href).searchParams.get('producto');
 if(deepCode)products=products.filter(p=>p.code===deepCode||(p.variants||[]).some(v=>v.code===deepCode));
 phone=/^\d{9,15}$/.test(result.phone)?result.phone:'';
 const categories=[...new Set(products.map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 for(const c of categories){const option=document.createElement('option');option.value=c;option.textContent=c;$('#category').append(option)}
 $('#search').addEventListener('input',draw);$('#category').addEventListener('change',draw);
 draw();
}catch(error){$('#products').replaceChildren();$('#error').hidden=false;$('#error').textContent='No pudimos abrir el catálogo. Actualiza la página para reintentar.'}
