import {
 FILAMENT_COLOR_GROUPS,FILAMENT_FINISHES,suggestFilamentColor,suggestFilamentFinish,
 displayFilamentHex,validFilamentHex,validFilamentFinish,validFilamentPalette
} from './filament-colors.js';
import {filamentSpool} from './filament-spool.js';

const autoPalette=name=>{
 const s=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/pastel|lavanda|menta|durazno/.test(s))return 'pasteles';
 if(/neon|fluor|electrico/.test(s))return 'neon';
 if(/metal|oro|plata|cobre|bronce|dorado/.test(s))return 'metalizados';
 if(/intenso|fuerte|esmeralda|vivo/.test(s))return 'intensos';
 return 'basicos';
};

export function filamentToneMarkup({name='',colorHex='',tonePalette='',finish='',esc=value=>String(value)}={}){
 const suggested=displayFilamentHex(name,colorHex);
 const group=validFilamentPalette(tonePalette)?tonePalette:autoPalette(name);
 const selectedFinish=validFilamentFinish(finish)?finish:suggestFilamentFinish(name);
 return `<section class="filament-tone-editor full" aria-label="Tono y acabado del carrete">
  <div class="filament-tone-preview" data-filament-spool-preview>${filamentSpool(name||'Nuevo filamento',suggested,esc,{finish:selectedFinish})}</div>
  <div class="filament-tone-controls">
   <strong>Color y acabado del filamento</strong>
   <p class="filament-tone-help" data-filament-tone-help>Elige una paleta o un tono exacto. El carrete conserva su aspecto fotográfico.</p>
   <label class="filament-select-label">Paleta de tonos
    <select name="tonePalette" aria-label="Paleta de tonos">
     ${FILAMENT_COLOR_GROUPS.map(g=>`<option value="${g.id}" ${g.id===group?'selected':''}>${esc(g.label)}</option>`).join('')}
    </select>
   </label>
   ${FILAMENT_COLOR_GROUPS.map(g=>`<div class="filament-tone-palette" data-tone-group="${g.id}" role="group" aria-label="Tonos ${esc(g.label)}" ${g.id!==group?'hidden':''}>
    ${g.colors.map(entry=>`<button type="button" class="filament-palette-choice" data-filament-hex="${entry.hex}" style="--palette-color:${entry.hex}" title="${esc(entry.name)}" aria-label="Usar tono ${esc(entry.name)}"></button>`).join('')}
   </div>`).join('')}
   <div class="filament-tone-choice"><label for="filamentToneInput">Elegir tono exacto</label>
    <input id="filamentToneInput" name="colorHex" type="color" value="${suggested}" aria-label="Elegir tono del filamento"><output data-filament-hex>${suggested.toUpperCase()}</output>
   </div>
   <label class="filament-select-label">Acabado del filamento
    <select name="finish" aria-label="Acabado del filamento">
     ${FILAMENT_FINISHES.map(f=>`<option value="${f.id}" ${f.id===selectedFinish?'selected':''}>${esc(f.label)}</option>`).join('')}
    </select>
   </label>
   <p class="filament-tone-help">El acabado ajusta los reflejos de la vista previa. El color y el acabado se guardan por separado del stock.</p>
  </div>
 </section>`;
}
export function bindFilamentTonePicker(form,inventory=[],esc=value=>String(value)){
 const section=form.querySelector('.filament-tone-editor'),picker=form.elements.colorHex;
 if(!section||!picker)return;
 const editing=form.dataset.kind==='filament-color';
 const oldName=form.elements.color?.value||'';
 const nameField=editing?form.elements.newName:form.elements.color;
 const finish=form.elements.finish,palette=form.elements.tonePalette;
 const existing=name=>inventory.find(item=>item.color===name);
 const updatePreview=()=>{
  const name=String(nameField?.value||'').trim(),hex=picker.value;
  section.querySelector('[data-filament-spool-preview]').innerHTML=filamentSpool(name||'Nuevo filamento',hex,esc,{finish:finish?.value||'normal'});
  section.querySelector('output[data-filament-hex]').textContent=hex.toUpperCase();
 };
 const updatePalette=()=>{
  for(const box of section.querySelectorAll('[data-tone-group]'))box.hidden=box.dataset.toneGroup!==palette.value;
 };
 const suggest=()=>{
  const name=String(nameField?.value||'').trim();
  const saved=existing(editing?oldName:name);
  const guess=suggestFilamentColor(name);
  const fixed=saved&&validFilamentHex(saved.colorHex);
  picker.value=displayFilamentHex(name,saved?.colorHex);
  palette.value=saved&&validFilamentPalette(saved.tonePalette)?saved.tonePalette:autoPalette(name);
  finish.value=saved&&validFilamentFinish(saved.finish)?saved.finish:suggestFilamentFinish(name);
  if(fixed||guess.recognized||!name){
   picker.setCustomValidity('');
   section.querySelector('[data-filament-tone-help]').textContent=fixed?'Color guardado para este filamento. Puedes modificarlo.':guess.recognized?'Tono sugerido automáticamente; ajusta si es necesario.':'Escribe el color para recibir una sugerencia.';
  }else{
   picker.setCustomValidity('No se reconoce este tono. Selecciona un color de la paleta o usa el selector.');
   section.querySelector('[data-filament-tone-help]').textContent='El nombre no coincide con la paleta automática. Elige un tono para continuar.';
  }
  updatePalette();updatePreview();
 };
 const userPick=()=>{
  picker.setCustomValidity('');
  section.querySelector('[data-filament-tone-help]').textContent='Tono personalizado seleccionado. Quedará guardado en el inventario.';
  updatePreview();
 };
 nameField?.addEventListener('input',editing?updatePreview:suggest);
 picker.addEventListener('input',userPick);
 picker.addEventListener('change',userPick);
 palette?.addEventListener('change',updatePalette);
 finish?.addEventListener('change',updatePreview);
 for(const button of section.querySelectorAll('.filament-palette-choice')){
  button.addEventListener('click',()=>{picker.value=button.dataset.filamentHex;userPick()});
 }
 suggest();
 return {updatePreview};
}
