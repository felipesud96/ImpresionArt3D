// Varios insumos fijos independientes del empaque y de extras elegidos por cliente.
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
// Los registros antiguos sin clasificación pertenecen a Empaques.
export function packagingChoices(items=[]){
 return items.filter(x=>x.active!==false&&String(x.kind||'empaque').toLowerCase()==='empaque')
  .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es'));
}
export function fixedSupplyChoices(items=[]){
 return items.filter(x=>x.kind==='insumo'&&x.active!==false).map(x=>({
  code:String(x.code),name:String(x.name),unitCost:Number(x.unitCost)||0,available:Number(x.available)||0
 }));
}
export function fixedSupplySeed(product,resources=[]){
 const list=Array.isArray(product?.fixedSupplies)?product.fixedSupplies.map(x=>({...x})):[];
 // Compatibilidad con productos creados durante la versión anterior, donde
 // el insumo ocupó erróneamente el lugar del empaque.
 const legacy=product?.defaultPackaging;
 if(legacy?.code&&resources.some(x=>x.code===legacy.code&&x.kind==='insumo')&&!list.some(x=>x.code===legacy.code))
  list.unshift({code:legacy.code,quantityPerUnit:Number(legacy.quantityPerUnit)||1});
 return list;
}
export function isLegacyFixedSupply(product,resources=[]){
 return !!product?.defaultPackaging?.code&&resources.some(x=>x.code===product.defaultPackaging.code&&x.kind==='insumo');
}
export function readFixedSupplies(form){
 const rows=[...form.querySelectorAll('[data-fixed-material-row]')];
 if(rows.length>6)throw new Error('Se permiten hasta 6 insumos fijos por producto.');
 const supplies=rows.map(row=>{
  const code=row.querySelector('[data-fixed-code]')?.value||'';
  const raw=row.querySelector('[data-fixed-qty]')?.value||'';
  return {code,quantityPerUnit:Number(raw)};
 }).filter(x=>x.code);
 if(supplies.some(x=>!Number.isFinite(x.quantityPerUnit)||x.quantityPerUnit<=0||x.quantityPerUnit>10000))
  throw new Error('Indica un consumo positivo y válido para cada insumo.');
 if(new Set(supplies.map(x=>x.code)).size!==supplies.length)
  throw new Error('No repitas el mismo insumo. Modifica su cantidad en la fila existente.');
 return supplies;
}
export function fixedSuppliesMarkup(product,resources=[]){
 const choices=fixedSupplyChoices(resources);
 const seed=fixedSupplySeed(product,resources);
 const options=code=>'<option value="">Seleccionar insumo</option>'+choices.map(x=>
  '<option value="'+escapeHTML(x.code)+'"'+(code===x.code?' selected':'')+'>'+escapeHTML(x.name)+' · $'+Math.round(x.unitCost).toLocaleString('es-CL')+'/un.</option>').join('');
 const row=({code='',quantityPerUnit=1}={})=>'<div class="fixed-material-row" data-fixed-material-row><label class="field"><span>Insumo</span><select data-fixed-code>'+options(code)+'</select></label><label class="field"><span>Consumo por unidad</span><input data-fixed-qty type="number" min="0.0001" max="10000" step="0.0001" value="'+escapeHTML(quantityPerUnit)+'"></label><button class="button small light" type="button" data-remove-fixed-material aria-label="Quitar insumo">Quitar</button></div>';
 return '<section class="fixed-material-editor full" id="fixedMaterialEditor"><div class="fixed-material-heading"><div><strong>Insumos fijos adicionales</strong><p>Puedes añadir varios materiales sin reemplazar el empaque. Se suman al costo de cada producto y se descuentan al registrar pedidos.</p></div><div class="fixed-material-actions"><button class="button small light" type="button" id="addFixedMaterial">+ Agregar insumo</button><button class="button small light" type="button" id="createFixedMaterial">Crear nuevo</button></div></div><div id="fixedMaterialRows">'+seed.map(x=>row(x)).join('')+'</div><p class="hint" id="fixedMaterialHint">'+(choices.length?'Indica el consumo por producto. Admite fracciones, por ejemplo 0,25 hoja. Hasta 6 insumos fijos.':'Aún no hay insumos activos. Créalo en Materiales → Insumos y vuelve aquí.')+'</p><div class="form-summary fixed-material-total"><span>Costo de insumos fijos por producto</span><strong id="fixedMaterialTotal">$0</strong></div><p class="hint">Si un material solo se usa cuando el cliente lo solicita, configúralo en el paso 6, no aquí.</p></section>';
}
export function bindFixedSupplies(form,resources=[]){
 const editor=form.querySelector('#fixedMaterialEditor');
 if(!editor)return;
 const list=editor.querySelector('#fixedMaterialRows');
 let currentResources=resources;
 const choices=()=>fixedSupplyChoices(currentResources);
 const refreshCost=()=>{
  let cost=0;
  for(const row of list.querySelectorAll('[data-fixed-material-row]')){
   const code=row.querySelector('[data-fixed-code]')?.value;
   const qty=Number(row.querySelector('[data-fixed-qty]')?.value);
   const item=choices().find(x=>x.code===code);
   if(item&&Number.isFinite(qty)&&qty>=0)cost+=item.unitCost*qty;
  }
  const total=editor.querySelector('#fixedMaterialTotal');
  if(total)total.textContent='$'+Math.round(cost).toLocaleString('es-CL');
 };
 const rowMarkup=()=>{
  const options='<option value="">Seleccionar insumo</option>'+choices().map(x=>'<option value="'+escapeHTML(x.code)+'">'+escapeHTML(x.name)+' · $'+Math.round(x.unitCost).toLocaleString('es-CL')+'/un.</option>').join('');
  return '<label class="field"><span>Insumo</span><select data-fixed-code>'+options+'</select></label><label class="field"><span>Consumo por unidad</span><input data-fixed-qty type="number" min="0.0001" max="10000" step="0.0001" value="1"></label><button class="button small light" type="button" data-remove-fixed-material>Quitar</button>';
 };
 editor.querySelector('#addFixedMaterial')?.addEventListener('click',()=>{
  if(list.querySelectorAll('[data-fixed-material-row]').length>=6)return;
  const div=document.createElement('div');div.className='fixed-material-row';div.dataset.fixedMaterialRow='';
  div.innerHTML=rowMarkup();list.append(div);refreshCost();refreshFixedSupplyOptions(form,currentResources);div.querySelector('[data-fixed-code]')?.focus();
 });
 list.addEventListener('change',refreshCost);
 list.addEventListener('input',refreshCost);
 list.addEventListener('click',e=>{
  if(e.target.closest('[data-remove-fixed-material]')){
   e.target.closest('[data-fixed-material-row]')?.remove();
   refreshFixedSupplyOptions(form,currentResources);
   refreshCost();
  }
 });
 refreshCost();
 refreshFixedSupplyOptions(form,currentResources);
 return updatedResources=>{
  currentResources=updatedResources;
  refreshFixedSupplyOptions(form,currentResources);
  refreshCost();
 };
}

export function refreshFixedSupplyOptions(form,resources=[]){
 const choices=fixedSupplyChoices(resources);
 for(const select of form.querySelectorAll('[data-fixed-code]')){
  const current=select.value;
  select.replaceChildren(new Option('Seleccionar insumo',''),...choices.map(x=>
   new Option(x.name+' · $'+Math.round(x.unitCost).toLocaleString('es-CL')+'/un.',x.code)));
  // No perder una selección al crear otro material.
  select.value=current;
 }
 const hint=form.querySelector('#fixedMaterialHint');
 if(hint&&choices.length)hint.textContent='Indica el consumo por producto. Puedes usar fracciones, por ejemplo 0,25 hoja. Hasta 6 insumos fijos.';
 const add=form.querySelector('#addFixedMaterial');
 if(add)add.disabled=form.querySelectorAll('[data-fixed-material-row]').length>=6;
}
