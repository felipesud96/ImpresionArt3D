// Tabla «Tamaños y precios» dentro de la edición del producto: todas las medidas de una vez.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const cleanGroupName=name=>String(name||'').replace(/\s+\d+(?:[.,]\d+)?\s*cm\s*$/i,'').trim();

function rowMarkup(r={}){
  const n=(name,label,value,attrs='')=>`<label class="size-cell"><span>${label}</span><input name="${name}" type="number" inputmode="decimal" min="0" step="any" value="${esc(value??'')}" ${attrs}></label>`;
  return `<div class="size-row" data-size-row>
    <input type="hidden" name="szCode" value="${esc(r.code||'')}">
    ${n('szSize','Tamaño (cm)',r.sizeCm,'placeholder="30"')}
    <label class="size-cell size-wide"><span>Medidas</span><input name="szDims" type="text" maxlength="80" value="${esc(r.dimensions||'')}" placeholder="Ej. 30 cm alto"></label>
    ${n('szGrams','Gramos',r.grams?Math.round(r.grams*10)/10:'','placeholder="160"')}
    ${n('szHours','Horas',r.hours,'placeholder="6"')}
    ${n('szPrice','Precio ($)',r.price,'placeholder="22000"')}
    <button type="button" class="button small ghost" data-size-remove aria-label="Quitar tamaño">✕</button>
  </div>`;
}

// product: producto que se edita (o null si es nuevo); variants: sus tamaños ya creados.
export function sizeTableMarkup(product,variants=[]){
  const grouped=Boolean(product?.sizeVariantGroup);
  const list=[...variants].sort((a,b)=>(a.sizeCm||0)-(b.sizeCm||0));
  return `<fieldset class="field full size-table">
    <p class="hint">El producto de arriba es un tamaño más; cada fila crea otro con su propio precio, horas y gramos. Los colores usan la misma receta, en proporción a los gramos.</p>
    ${grouped?'':`<label class="field"><span>Tamaño de este producto (cm)</span><input name="baseSizeCm" type="number" min="0.01" max="200" step="0.01" placeholder="Ej. 20"></label>`}
    <div class="size-rows" data-size-rows>${list.map(rowMarkup).join('')}</div>
    <button type="button" class="button small" data-size-add>+ Agregar tamaño</button>
  </fieldset>`;
}

export function bindSizeTable(form){
  const box=form.querySelector('[data-size-rows]');if(!box)return;
  form.querySelector('[data-size-add]').addEventListener('click',()=>{
    box.insertAdjacentHTML('beforeend',rowMarkup());box.lastElementChild.querySelector('input[name=szSize]').focus();
  });
  box.addEventListener('click',e=>{
    const b=e.target.closest('[data-size-remove]');if(!b)return;
    const row=b.closest('[data-size-row]');
    if(row.querySelector('[name=szCode]').value){row.querySelectorAll('input[type=number],input[type=text]').forEach(i=>{i.value=''});row.hidden=true;return}
    row.remove();
  });
}

// Filas escritas (las vacías se ignoran). Las de tamaños existentes que quedaron en blanco no se tocan.
export function readSizeRows(form){
  return [...form.querySelectorAll('[data-size-row]')].map(r=>{
    const g=n=>r.querySelector(`[name=${n}]`).value.trim();
    return {code:g('szCode')||undefined,sizeCm:g('szSize'),dimensions:g('szDims'),grams:g('szGrams'),hours:g('szHours'),price:g('szPrice')};
  }).filter(r=>r.sizeCm!==''||r.price!==''||r.grams!=='');
}
