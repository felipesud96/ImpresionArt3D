import {FILAMENT_PALETTE,suggestFilamentColor,displayFilamentHex,validFilamentHex} from './filament-colors.js';
import {filamentSpool} from './filament-spool.js';

// Un solo editor reutilizable para registrar compras y corregir tonos ya existentes.
export function filamentToneMarkup({name='',colorHex='',esc=value=>String(value)}={}){
 const suggested=displayFilamentHex(name,colorHex);
 return `<section class="filament-tone-editor full" aria-label="Vista previa del carrete">
  <div class="filament-tone-preview" data-filament-spool-preview>${filamentSpool(name||'Nuevo filamento',suggested,esc)}</div>
  <div class="filament-tone-controls">
   <strong>Tono del carrete</strong>
   <p class="filament-tone-help" data-filament-tone-help>Se sugiere desde el nombre del color. Puedes ajustarlo antes de guardar.</p>
   <div class="filament-tone-choice"><label for="filamentToneInput">Elegir tono</label><input id="filamentToneInput" name="colorHex" type="color" value="${suggested}" aria-label="Elegir tono del filamento"><output data-filament-hex>${suggested.toUpperCase()}</output></div>
   <div class="filament-tone-palette" role="group" aria-label="Colores sugeridos">
    ${FILAMENT_PALETTE.map(entry=>`<button type="button" class="filament-palette-choice" data-filament-hex="${entry.hex}" style="--palette-color:${entry.hex}" title="${esc(entry.name)}" aria-label="Usar tono ${esc(entry.name)}"></button>`).join('')}
   </div>
  </div>
 </section>`;
}
export function bindFilamentTonePicker(form,inventory=[],esc=value=>String(value)){
 const section=form.querySelector('.filament-tone-editor'),picker=form.elements.colorHex;
 if(!section||!picker)return;
 const colorField=form.elements.color;
 let manual=false;
 const existing=name=>inventory.find(item=>item.color===name);
 const updatePreview=()=>{
  const name=String(colorField?.value||'').trim(),hex=picker.value;
  section.querySelector('[data-filament-spool-preview]').innerHTML=filamentSpool(name||'Nuevo filamento',hex,esc);
  section.querySelector('[data-filament-hex]').textContent=hex.toUpperCase();
 };
 const suggest=()=>{
  const name=String(colorField?.value||'').trim(),saved=existing(name);
  const guess=suggestFilamentColor(name),fixed=saved&&validFilamentHex(saved.colorHex);
  if(fixed||guess.recognized||!name){
   picker.value=displayFilamentHex(name,saved?.colorHex);
   picker.setCustomValidity('');
   section.querySelector('[data-filament-tone-help]').textContent=fixed?'Tono guardado para este filamento. Puedes modificarlo.':guess.recognized?'Tono sugerido automáticamente. Ajusta si es necesario.':'Escribe el nombre del color y se mostrará una sugerencia.';
  }else{
   picker.value=guess.hex;
   picker.setCustomValidity('No se reconoce este tono. Selecciona un color de la paleta o usa el selector.');
   section.querySelector('[data-filament-tone-help]').textContent='Este tono no está en la paleta automática. Selecciona el color real antes de guardar.';
  }
  manual=false;updatePreview();
 };
 const userPick=()=>{manual=true;picker.setCustomValidity('');section.querySelector('[data-filament-tone-help]').textContent='Tono personalizado seleccionado; quedará guardado en el inventario.';updatePreview();};
 colorField?.addEventListener('input',suggest);
 picker.addEventListener('input',userPick);
 picker.addEventListener('change',userPick);
 section.querySelectorAll('[data-filament-hex]').forEach(button=>{
  if(button.tagName!=='BUTTON')return;
  button.addEventListener('click',()=>{picker.value=button.dataset.filamentHex;userPick();});
 });
 suggest();
 // Al corregir un filamento existente, conservar su tono aunque el nombre no se edite.
 if(form.dataset.kind==='filament-color'&&validFilamentHex(existing(colorField?.value)?.colorHex)){
  picker.value=existing(colorField.value).colorHex;updatePreview();
 }
 return {isManual:()=>manual};
}
