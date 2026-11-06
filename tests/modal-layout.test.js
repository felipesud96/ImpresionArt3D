import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindFilamentTonePicker} from '../public/filament-color-ui.js';

const css=readFileSync(new URL('../public/styles.css',import.meta.url),'utf8');
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');

test('Todos los formularios comparten cuadrícula segura y acciones de ancho completo',()=>{
 assert.match(css,/\.modal-panel \.form-grid\s*\{\s*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.modal-panel \.form-grid > :is\(\.full,\.form-foot,\.form-error\)\s*\{\s*grid-column:1\/-1/);
 assert.match(css,/\.modal-panel \.form-grid > \.form-foot\s*\{\s*display:flex/);
 assert.match(css,/\.modal-panel \.form-grid > :is\(\.form-section-title,\.form-summary,\.settings-note,\.quote-result,\.color-palette\)/);
 assert.match(css,/@media\(max-width:700px\)/);
 assert.match(css,/\.modal-panel \.form-foot \.button\{flex:1 1 130px\}/);
 assert.match(app,/const submitFooter=\(label\)=>`<div class="form-foot">/);
 assert.match(app,/class="form-grid"\>\$\{conf\.form\}/);
});
test('Filamento y compras tienen diálogos amplios sin perder el diseño general',()=>{
 assert.match(app,/kind==='filament-color'\?'filament-editor-modal'/);
 assert.match(app,/kind==='purchase'\?'filament-purchase-modal'/);
 assert.match(css,/\.modal-panel\.filament-editor-modal,/);
 assert.match(css,/\.modal-panel\.filament-purchase-modal\s*\{/);
 assert.match(css,/grid-template-columns:minmax\(145px,185px\) minmax\(0,1fr\)/);
 assert.match(css,/:is\(\.filament-editor-modal,\.filament-purchase-modal\) \.filament-tone-editor\s*\{\s*grid-column:1\/-1/);
});

function listenerField(value){
 return {value,handlers:{},addEventListener(type,fn){this.handlers[type]=fn},setCustomValidity(msg){this.validationMessage=msg}};
}
test('Cambiar un tono actualiza solamente el indicador HEX, nunca escribe sobre un círculo',()=>{
 const newName=listenerField('Azul petróleo');
 const original=listenerField('Azul petróleo');
 const picker=listenerField('#187c91');
 const finish=listenerField('normal');
 const palette=listenerField('basicos');
 const preview={innerHTML:''},output={textContent:''},help={textContent:''};
 const firstSwatch=listenerField('');
 firstSwatch.dataset={filamentHex:'#ffd34c'};
 firstSwatch.textContent='';
 const groups=[
  {dataset:{toneGroup:'basicos'},hidden:false},
  {dataset:{toneGroup:'pasteles'},hidden:true}
 ];
 const section={
  querySelector(selector){
   if(selector==='[data-filament-spool-preview]')return preview;
   if(selector==='output[data-filament-hex]')return output;
   if(selector==='[data-filament-tone-help]')return help;
   throw new Error('Selector inesperado: '+selector);
  },
  querySelectorAll(selector){
   if(selector==='[data-tone-group]')return groups;
   if(selector==='.filament-palette-choice')return [firstSwatch];
   return [];
  }
 };
 const form={
  dataset:{kind:'filament-color'},
  elements:{newName,color:original,colorHex:picker,finish,tonePalette:palette},
  querySelector(selector){return selector==='.filament-tone-editor'?section:null}
 };
 bindFilamentTonePicker(form,[{color:'Azul petróleo',colorHex:'#187c91',finish:'normal',tonePalette:'basicos'}],x=>x);
 assert.equal(output.textContent,'#187C91');
 assert.equal(firstSwatch.textContent,'');
 assert.match(preview.innerHTML,/--filament-color:#187c91/);
 firstSwatch.handlers.click();
 assert.equal(output.textContent,'#FFD34C');
 assert.equal(firstSwatch.textContent,'');
 assert.equal(picker.validationMessage,'');
 assert.match(preview.innerHTML,/--filament-color:#ffd34c/);
});
