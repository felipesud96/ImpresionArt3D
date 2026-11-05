import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestFilamentColor,displayFilamentHex,validFilamentHex} from '../public/filament-colors.js';
import {filamentToneMarkup} from '../public/filament-color-ui.js';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';

test('El carrete reconoce nombres libres de nuevos tonos y acentos',()=>{
 assert.deepEqual(suggestFilamentColor('PLA Seda Azul Petróleo'),{hex:'#187c91',recognized:true});
 assert.equal(suggestFilamentColor('PETG verde menta').hex,'#83c9ad');
 assert.equal(suggestFilamentColor('Rojo vino').hex,'#843f55');
 assert.equal(suggestFilamentColor('Dorado metalizado').hex,'#d9b35e');
 assert.equal(suggestFilamentColor('Mi tono especial').recognized,false);
 assert.equal(displayFilamentHex('Blanco','#123ABC'),'#123abc');
 assert.equal(displayFilamentHex('Blanco','not a hex'),'#f4f5f2');
 assert.equal(validFilamentHex('#abcdef'),true);
 assert.equal(validFilamentHex('<script>'),false);
});
test('El editor muestra carrete en vivo, selector y tonos sugeridos',()=>{
 const html=filamentToneMarkup({name:'Azul petróleo',esc:x=>x});
 assert.match(html,/name="colorHex"/);
 assert.match(html,/type="color"/);
 assert.match(html,/--filament-color:#187c91/);
 assert.match(html,/data-filament-spool-preview/);
 assert.match(html,/data-filament-hex="#ffd34c"/);
});
test('El tono personalizado persiste en inventario sin alterar stock ni generar compras al editarlo',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 const color='Azul petróleo';
 applyDatabaseAction(data,'create-purchase',{category:'Filamento',color,colorHex:'#187c91',rolls:1,gramsPerRoll:1000,total:15000,received:true,date:'2026-11-05'});
 const item=projectDatabaseState(data).inventory.find(x=>x.color===color);
 assert.equal(item.colorHex,'#187c91');
 const count=data.state.purchases.length;
 const before=item.available;
 applyDatabaseAction(data,'set-filament-color',{color,colorHex:'#115577'});
 const changed=projectDatabaseState(data).inventory.find(x=>x.color===color);
 assert.equal(changed.colorHex,'#115577');
 assert.equal(changed.available,before);
 assert.equal(data.state.purchases.length,count);
 applyDatabaseAction(data,'create-purchase',{category:'Filamento',color,colorHex:'#118899',rolls:1,gramsPerRoll:1000,total:14000,received:true,date:'2026-11-05'});
 assert.equal(data.state.inventory.filter(x=>x.color===color).length,1);
 assert.equal(projectDatabaseState(data).inventory.find(x=>x.color===color).colorHex,'#118899');
 assert.throws(()=>applyDatabaseAction(data,'set-filament-color',{color,colorHex:'red'}),/tono de color válido/);
 assert.throws(()=>applyDatabaseAction(data,'create-purchase',{category:'Filamento',color:'Otro',colorHex:'red',rolls:1,gramsPerRoll:1000,total:14000}),/tono de color válido/);
});
