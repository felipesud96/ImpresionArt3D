import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 quoteDraftValidate,saveQuoteDraftList,setQuoteDraftStatus,removeQuoteDraft,
 readLocalQuotes,writeLocalQuotes
} from '../public/quote-drafts.js';
import {quoteDraftsMarkup} from '../public/quote-draft-views.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';
import {makeDemoStore} from '../server/demo.js';

const seed={customer:'Marieta',phone:'56912345678',productName:'Porta foto circular',
 code:'DEMO-004',quantity:7,price:2000,colors:['Dorado'],
 photoUnits:7,photoUnitPrice:500,total:17500,status:'Borrador'};
const date='2026-11-09T17:30:00.000Z';
const makeState=()=>createImportedState(makeDemoStore().snapshot());
test('Guarda un borrador con precio y personalización sin crear una venta',()=>{
 const data=makeState();
 const original=data.state.sales.length;
 const record=applyDatabaseAction(data,'save-quote-draft',seed);
 assert.equal(record.customer,'Marieta');
 assert.equal(record.status,'Borrador');
 assert.equal(record.total,17500);
 assert.equal(projectDatabaseState(data).quoteDrafts.length,1);
 assert.equal(data.state.sales.length,original);
 assert.equal(record.photoUnits,7);
});
test('Permite retomar, editar y marcar enviada, conservando el mismo identificador',()=>{
 const data=makeState();
 const original=applyDatabaseAction(data,'save-quote-draft',seed);
 const updated=applyDatabaseAction(data,'save-quote-draft',{...original,price:2200,total:18900});
 assert.equal(updated.id,original.id);
 assert.equal(projectDatabaseState(data).quoteDrafts.length,1);
 assert.equal(updated.total,18900);
 const sent=applyDatabaseAction(data,'quote-status',{id:original.id,status:'Enviada'});
 assert.equal(sent.status,'Enviada');
 assert.equal(projectDatabaseState(data).quoteDrafts[0].status,'Enviada');
});
test('Aceptar requiere un pedido válido, no basta con pulsar un botón',()=>{
 const data=makeState();
 const saved=applyDatabaseAction(data,'save-quote-draft',seed);
 const originalCount=data.state.sales.length;
 assert.throws(()=>applyDatabaseAction(data,'quote-status',{id:saved.id,status:'Aceptada'}),/Primero debe guardarse el pedido/);
 assert.throws(()=>applyDatabaseAction(data,'save-quote-draft',{...seed,status:'Aceptada'}),/crea primero el pedido/);
 assert.equal(data.state.sales.length,originalCount);
 const accepted=applyDatabaseAction(data,'quote-status',{id:saved.id,status:'Aceptada',orderRow:18});
 assert.equal(accepted.acceptedOrderRow,18);
 assert.equal(accepted.status,'Aceptada');
 assert.throws(()=>applyDatabaseAction(data,'save-quote-draft',{...seed,id:saved.id}),/no puede editarse/);
 assert.throws(()=>applyDatabaseAction(data,'delete-quote-draft',{id:saved.id}),/No puedes eliminar/);
});
test('Se puede rechazar o borrar un borrador sin modificar ventas',()=>{
 const data=makeState(),n=data.state.sales.length;
 const saved=applyDatabaseAction(data,'save-quote-draft',seed);
 applyDatabaseAction(data,'quote-status',{id:saved.id,status:'Rechazada'});
 assert.equal(projectDatabaseState(data).quoteDrafts[0].status,'Rechazada');
 applyDatabaseAction(data,'delete-quote-draft',{id:saved.id});
 assert.equal(projectDatabaseState(data).quoteDrafts.length,0);
 assert.equal(data.state.sales.length,n);
});
test('Cotización sin calcular no se presenta como $0',()=>{
 const q=quoteDraftValidate({...seed,total:null},{now:date});
 assert.equal(q.total,null);
 const h=quoteDraftsMarkup([q],{esc:String,clp:n=>'$'+n,backend:'postgres'});
 assert.match(h,/Sin calcular/);
 assert.match(h,/Marieta/);
 assert.match(h,/Crear pedido al aceptar/);
});
test('En Google Sheets los borradores permanecen en el navegador después de recargar',()=>{
 const entries=new Map();
 const store={getItem:key=>entries.get(key)||null,setItem:(key,value)=>entries.set(key,value)};
 const first=saveQuoteDraftList([],{...seed},date);
 writeLocalQuotes(store,first.items);
 const second=readLocalQuotes(store);
 assert.equal(second.length,1);
 assert.equal(second[0].customer,'Marieta');
 assert.equal(second[0].total,17500);
 const page=quoteDraftsMarkup(second,{esc:String,clp:n=>'$'+n,backend:'sheets'});
 assert.match(page,/se conservan en este navegador/);
 assert.match(page,/dispositivos/);
});
test('Valida entradas, evita estados fraudulentos y protege IDs',()=>{
 assert.throws(()=>quoteDraftValidate({...seed,quantity:0}),/Cantidad/);
 assert.throws(()=>quoteDraftValidate({...seed,photoUnits:8}),/fotografías/);
 assert.throws(()=>quoteDraftValidate({...seed,customer:''}),/nombre del cliente/);
 assert.throws(()=>saveQuoteDraftList([],{...seed,status:'Aceptada'}),/crea primero/);
 assert.throws(()=>quoteDraftValidate({...seed,id:'../../hack'}),/Identificador/);
});
test('La pestaña Cotizaciones está en Ventas y el frontend conserva el vínculo con pedidos',async()=>{
 const {moduleForRoute,moduleTabs}=await import('../public/navigation.js');
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.equal(moduleForRoute('cotizaciones').id,'ventas');
 assert.ok(moduleTabs('cotizaciones').some(([route,label])=>route==='cotizaciones'&&label==='Cotizaciones'));
 for(const value of ['saveOpenQuotation','saveQuoteDraftFromValues','finishAcceptedQuote','quoteDraftsMarkup','quoteDraftStatus','Guardar borrador'])
  assert.ok(app.includes(value),value);
 assert.match(app,/if\(r\)\{clearOrderDraft\(\);quotePreset=null;await finishAcceptedQuote/);
});

import {multiQuotationData,quoteSvg} from '../public/quote-image.js';
test('cotización de varios productos: valida líneas, resume cantidades y conserva items',()=>{
 const d=quoteDraftValidate({customer:'Ana',items:[{code:'A',name:'Esfera',quantity:2,price:4500},{code:'B',quantity:3,price:1500,extra:300,addOnUnits:1}],rushFee:2000,total:15800});
 assert.equal(d.code,'A');assert.equal(d.quantity,5);assert.equal(d.items.length,2);assert.equal(d.items[1].extra,300);assert.equal(d.rushFee,2000);
 assert.throws(()=>quoteDraftValidate({customer:'Ana',items:[{code:'A',quantity:0,price:1}]}),/cantidad/i);
 assert.throws(()=>quoteDraftValidate({customer:'Ana',items:[{code:'A',quantity:1,price:1,addOnUnits:2}]}),/fotograf/i);
 assert.throws(()=>quoteDraftValidate({customer:'Ana',items:Array.from({length:16},()=>({code:'A',quantity:1,price:1}))}),/15/);
});
test('imagen de cotización de varios productos suma líneas y recargo',()=>{
 const data=multiQuotationData({customer:'Ana & Co',items:[{name:'Esfera',quantity:2,unitPrice:4500},{name:'Llavero',quantity:4,unitPrice:1500,extra:800}],rushFee:2000,date:'2026-12-17'});
 assert.equal(data.total,2*4500+4*1500+800+2000);
 const svg=quoteSvg(data);assert.match(svg,/COTIZACIÓN/);assert.match(svg,/Ana &amp; Co/);assert.match(svg,/\$17\.800/);
 assert.throws(()=>multiQuotationData({items:[]}),/al menos/);
});
