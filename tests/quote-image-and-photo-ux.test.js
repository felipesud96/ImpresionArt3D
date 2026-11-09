import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quotationData,quoteSvg,quoteClp,quoteImageName,QUOTE_WIDTH,QUOTE_HEIGHT} from '../public/quote-image.js';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction,projectDatabaseState} from '../server/postgres-state.js';

const example={product:{code:'PORTA-001',name:'Porta Foto Regalo'},quantity:2,gross:4000,unitPrice:2000};
const make=overrides=>quotationData({quote:example,customer:'María González',colors:['Blanco'],photoUnits:1,photoUnitPrice:300,date:new Date(2026,10,9),...overrides});

test('La cotización usa CLP y muestra el adicional de fotografías una sola vez',()=>{
 const data=make();
 assert.equal(data.baseTotal,4000);
 assert.equal(data.surcharge,300);
 assert.equal(data.total,4300);
 assert.equal(quoteClp(data.total),'$4.300');
 assert.equal(data.date,'09/11/2026');
 const svg=quoteSvg(data);
 assert.match(svg,/IMPRESIONART3D/);
 assert.match(svg,/Diseñamos lo que tu mente crea/);
 assert.match(svg,/COTIZACIÓN/);
 assert.match(svg,/María González/);
 assert.match(svg,/Porta Foto Regalo/);
 assert.match(svg,/Fotografía impresa/);
 assert.match(svg,/Sí · 1 unidad/);
 assert.match(svg,/\$4.300/);
 assert.match(svg,/xmlns="http:\/\/www.w3.org\/2000\/svg"/);
 assert.match(svg,/width="1080" height="1350"/);
 assert.equal(QUOTE_WIDTH,1080);
 assert.equal(QUOTE_HEIGHT,1350);
});
test('Sin foto no añade costos ni consumo inexistente y se marca No',()=>{
 const data=make({photoUnits:0});
 assert.equal(data.surcharge,0);
 assert.equal(data.total,data.baseTotal);
 assert.match(quoteSvg(data),/Fotografía impresa/);
 assert.match(quoteSvg(data),/>No<\/text>/);
});
test('Se rechazan cantidades de fotos imposibles',()=>{
 assert.throws(()=>make({photoUnits:3}),/cantidad con foto/);
 assert.throws(()=>make({photoUnits:-1}),/cantidad con foto/);
 assert.throws(()=>make({photoUnitPrice:-200}),/precio de la foto/);
});
test('Nombres del cliente y productos se escapan para evitar SVG no válido',()=>{
 const data=make({customer:'A & B <script>alert(1)</script>',quote:{...example,product:{code:'P',name:'Fotografía <regalo>'}}});
 const svg=quoteSvg(data);
 assert.doesNotMatch(svg,/<script>/);
 assert.match(svg,/&amp;/);
 assert.match(svg,/&lt;script&gt;/);
 assert.match(svg,/&lt;regalo&gt;/);
 assert.match(quoteImageName(data),/^Cotizacion_ImpresionArt3D_/);
});
test('La venta conserva costo y consumo de papel como parte del pedido',()=>{
 const data=createImportedState(makeDemoStore().snapshot());
 data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
 applyDatabaseAction(data,'set-energy',{averageWatts:160});
 applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-01-01',clpPerKwh:250});
 const paper=applyDatabaseAction(data,'package-item',{kind:'insumo',name:'Papel fotográfico',initial:20,initialUnitCost:120,minimum:0});
 applyDatabaseAction(data,'patch-product',{row:9,price:2000,optionalSupply:{code:paper.code,label:'Fotografía impresa',unitsPerSelection:1,pricePerSelection:300}});
 const saved=applyDatabaseAction(data,'create-order',{client:'María González',date:'2026-11-09',boleta:'No',payment:'Pendiente',status:'Por hacer',
  items:[{code:'DEMO-004',quantity:2,price:2000,colors:['Blanco'],addOnUnits:1}]
 });
 const order=data.state.sales.find(x=>x.row===saved.row);
 assert.equal(order.gross,4300);
 assert.equal(order.items[0].optionalSupply.units,1);
 assert.equal(order.items[0].optionalSupply.saleAmount,300);
 assert.equal(projectDatabaseState(data).packaging.items.find(x=>x.code===paper.code).available,19);
});
test('El formulario del pedido hace explícito foto sí/no y el cotizador permite imagen',()=>{
 const orderCode=readFileSync(new URL('../public/order-lines.js',import.meta.url),'utf8');
 const appCode=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 for(const text of ['Con foto impresa','Sin foto','order-photo-status','data-role="photo-choice"'])assert.ok(orderCode.includes(text),text);
 for(const text of ['Descargar imagen PNG','Enviar por WhatsApp','quoteSvg(data)','downloadPreparedQuotePng(data,pngReady)','sharePreparedQuotePng(data,pngReady)','openModal(\'order-multi\')'])assert.ok(appCode.includes(text),text);
});
