// Compra de filamento con varios colores y datos de la última compra de cada color.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const same=(a,b)=>String(a||'').trim().toLocaleLowerCase('es-CL')===String(b||'').trim().toLocaleLowerCase('es-CL');

// Última compra de filamento de un color (las compras nuevas van primero).
export function lastColorPurchase(purchases,color){
  if(!String(color||'').trim())return null;
  return (purchases||[]).find(p=>p.category==='Filamento'&&same(p.color,color)&&Number(p.rolls)>0&&Number(p.total)>0)||null;
}
export function purchaseTotal(first,extra){
  return [first,...extra].reduce((sum,l)=>sum+(Number(l.total)||0),0);
}

export function purchaseLinesMarkup(){
  return `<div class="field full purchase-lines" data-purchase-lines>
    <div class="known-client-bar" data-last-purchase hidden></div>
    <div data-lines></div>
    <button type="button" class="button small" data-add-line>+ Agregar otro color a esta compra</button>
    <p class="hint" data-lines-summary aria-live="polite"></p>
  </div>`;
}
const lineMarkup=()=>`<div class="purchase-line" data-line>
  <label class="size-cell purchase-color"><span>Color</span><input name="lnColor" type="text" list="knownFilaments" maxlength="75" placeholder="Ej. Roble"></label>
  <label class="size-cell"><span>Rollos</span><input name="lnRolls" type="number" min="1" step="1" value="1"></label>
  <label class="size-cell"><span>Gramos por rollo</span><input name="lnGrams" type="number" min="1" step="1" value="1000"></label>
  <label class="size-cell"><span>Total ($)</span><input name="lnTotal" type="number" min="1" step="1" placeholder="15000"></label>
  <button type="button" class="button small ghost" data-remove-line aria-label="Quitar color">✕</button>
</div>`;

export function readPurchaseLines(form){
  return [...form.querySelectorAll('[data-line]')].map(r=>{
    const g=n=>r.querySelector(`[name=${n}]`).value.trim();
    return {color:g('lnColor'),rolls:g('lnRolls'),gramsPerRoll:g('lnGrams'),total:g('lnTotal')};
  }).filter(l=>l.color||l.total);
}

export function bindPurchaseLines(form,state,{clp}){
  const box=form.querySelector('[data-purchase-lines]');if(!box)return;
  const lines=box.querySelector('[data-lines]'),summary=box.querySelector('[data-lines-summary]'),bar=box.querySelector('[data-last-purchase]');
  // Colores que ya tienes, para escribir menos.
  if(!document.getElementById('knownFilaments')){
    const dl=document.createElement('datalist');dl.id='knownFilaments';
    dl.innerHTML=(state.inventory||[]).map(i=>`<option value="${esc(i.color)}"></option>`).join('');form.append(dl);
  }
  form.elements.color?.setAttribute('list','knownFilaments');
  const totalLabel=form.elements.total?.closest('label')?.querySelector('span');
  const refresh=()=>{
    const extra=readPurchaseLines(form),filament=form.elements.category.value==='Filamento';
    box.hidden=!filament;
    if(totalLabel)totalLabel.textContent=extra.length?'Total de este color ($)':'Total pagado ($)';
    const first={total:form.elements.total.value};
    summary.textContent=extra.length?`Total de la compra: ${clp(purchaseTotal(first,extra))} · ${extra.length+1} colores. Se guarda cada color en su stock y se paga junto (misma forma de pago).`:'';
  };
  box.querySelector('[data-add-line]').addEventListener('click',()=>{lines.insertAdjacentHTML('beforeend',lineMarkup());lines.lastElementChild.querySelector('[name=lnColor]').focus();refresh()});
  lines.addEventListener('click',e=>{const b=e.target.closest('[data-remove-line]');if(b){b.closest('[data-line]').remove();refresh()}});
  lines.addEventListener('input',refresh);form.elements.total.addEventListener('input',refresh);form.elements.category.addEventListener('change',()=>{refresh();suggest()});
  // Datos de la última compra de este color.
  let last=null;
  function suggest(){
    const next=form.elements.category.value==='Filamento'?lastColorPurchase(state.purchases,form.elements.color.value):null;
    if(next===last)return;   // no redibujar: si no, el botón desaparece justo al hacer clic (el campo pierde el foco)
    last=next;bar.hidden=!last;
    if(last)bar.innerHTML=`<span>Última compra de <b>${esc(last.color)}</b>: ${esc(last.rolls)} ${Number(last.rolls)===1?'rollo':'rollos'} · ${clp(last.total)} · ${esc(last.supplier||'sin proveedor')}</span><button type="button" class="button small" data-use-last>Usar esos datos</button>`;
  }
  bar.addEventListener('click',e=>{
    if(!e.target.closest('[data-use-last]')||!last)return;
    const set=(n,v)=>{if(form.elements[n]&&v!==undefined&&v!==null)form.elements[n].value=v};
    set('supplier',last.supplier);set('rolls',last.rolls);set('gramsPerRoll',Number(last.grams)&&Number(last.rolls)?Math.round(last.grams/last.rolls):1000);set('total',last.total);set('boleta',last.boleta);
    refresh();
  });
  form.elements.color.addEventListener('input',suggest);form.elements.color.addEventListener('change',suggest);
  refresh();
}
