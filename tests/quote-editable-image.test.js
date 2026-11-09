import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quotationData,quoteSvg,DEFAULT_QUOTE_PAYMENT,DEFAULT_QUOTE_THANKS} from '../public/quote-image.js';
import {quoteDraftValidate,saveQuoteDraftList} from '../public/quote-drafts.js';

const quote={product:{code:'CIRC-1',name:'Porta foto Circular'},quantity:7,unitPrice:2000,gross:14000};
const input={customer:'Marieta',code:'CIRC-1',productName:'Porta foto Circular',
 quantity:7,price:2000,colors:['Dorado'],photoUnits:7,photoUnitPrice:500,total:17500,status:'Borrador',
 quoteDate:'2026-11-09',delivery:'2026-11-21',
 thanksText:'¡Gracias por elegirnos!',paymentText:'Confirma tu pedido con abono o pago total.'};

test('La fecha y los dos mensajes del pie se pueden modificar en el borrador',()=>{
 const first=saveQuoteDraftList([],input,'2026-11-09T12:00:00Z');
 const old=first.entry;
 assert.equal(old.quoteDate,'2026-11-09');
 assert.equal(old.delivery,'2026-11-21');
 assert.equal(old.thanksText,'¡Gracias por elegirnos!');
 const next=saveQuoteDraftList(first.items,{...old,delivery:'2026-11-25',paymentText:'Aceptamos abono o pago total.'},'2026-11-09T13:00:00Z');
 assert.equal(next.items.length,1);
 assert.equal(next.entry.id,old.id);
 assert.equal(next.entry.delivery,'2026-11-25');
 assert.equal(next.entry.paymentText,'Aceptamos abono o pago total.');
});
test('La imagen usa la fecha elegida y no conserva la leyenda CLP',()=>{
 const image=quotationData({quote,customer:'Marieta',colors:['Dorado'],photoUnits:7,photoUnitPrice:500,
  date:'2026-11-09',delivery:'2026-11-25',deliveryManual:true,
  thanksText:'¡Gracias por elegirnos!',paymentText:'Aceptamos abono o pago total.'});
 const svg=quoteSvg(image);
 assert.match(svg,/Fecha: 09\/11\/2026/);
 assert.match(svg,/Fecha de entrega: 25\/11\/2026/);
 assert.match(svg,/¡Gracias por elegirnos!/);
 assert.match(svg,/Aceptamos abono o pago total/);
 assert.doesNotMatch(svg,/Valores en CLP/);
 assert.match(svg,/TOTAL: \$17\.500/);
});
test('La fecha automática se identifica como estimada cuando no hay fecha manual',()=>{
 const image=quotationData({quote,delivery:'2026-11-27'});
 assert.match(quoteSvg(image),/Entrega estimada: 27\/11\/2026/);
});
test('Por defecto mantiene los mensajes cálidos y legibles',()=>{
 const svg=quoteSvg(quotationData({quote}));
 assert.match(svg,new RegExp(DEFAULT_QUOTE_THANKS));
 assert.match(svg,/Puedes confirmar tu pedido/);
 assert.match(svg,/con abono o con el/);
 assert.match(svg,/pago total/);
 assert.match(svg,/font-size="30"/);
 assert.ok(DEFAULT_QUOTE_PAYMENT.length>45);
});
test('Las fechas inválidas no se guardan en la cotización',()=>{
 assert.throws(()=>quoteDraftValidate({...input,quoteDate:'mañana'}),/Fecha de cotización inválida/);
 assert.throws(()=>quoteDraftValidate({...input,delivery:'próxima semana'}),/Fecha de entrega inválida/);
});
test('La web muestra controles para editar fecha, pie y regenerar PNG',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 for(const v of ['quoteDate','quoteDelivery','quoteThanks','quotePayment','editQuoteImage','quoteFooterEditor']){
  assert.ok(app.includes(v),v);
 }
 assert.match(app,/date:val\('quoteDate'\)\|\|today\(\)/);
 assert.match(app,/delivery:val\('quoteDelivery'\)\|\|q\.work\?\.estimatedDelivery/);
 assert.match(app,/quotePngBlob\(data\)/);
});
