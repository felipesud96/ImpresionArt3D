import test from 'node:test';
import assert from 'node:assert/strict';
import {saleReceiptSvg,saleReceiptName} from '../public/sale-receipt.js';

const sample={
 folio:'42',date:'07/12/2026',customer:'María & José',
 items:[
  {name:'Esfera personalizada',quantity:2,unitPrice:3500,subtotal:7000},
  {name:'Marco de foto',quantity:1,unitPrice:5000,subtotal:5000}
 ],
 subtotal:12000,rushFee:1000,total:13000,paidAmount:5000,paidUnknown:false
};

test('El comprobante muestra la marca, el folio, los artículos y los pagos',()=>{
 const svg=saleReceiptSvg(sample);
 for(const value of ['IMPRESIONART3D','COMPROBANTE DE VENTA','N.º 42','Esfera personalizada','Marco de foto','$13.000','$5.000','$8.000','No válido como boleta tributaria'])
  assert.ok(svg.includes(value),`Falta ${value}`);
 assert.ok(svg.includes('María &amp; José'));
});

test('El comprobante no expone costos, márgenes ni ganancias internas',()=>{
 const svg=saleReceiptSvg(sample);
 for(const value of ['Ganancia','Costo de producción','Filamento','Margen'])
  assert.equal(svg.includes(value),false);
});

test('El saldo por conciliar no se presenta como un monto confirmado',()=>{
 const svg=saleReceiptSvg({...sample,paidUnknown:true});
 assert.ok(svg.includes('Por conciliar'));
});

test('El nombre del archivo identifica el folio sin datos del cliente',()=>{
 assert.equal(saleReceiptName(sample),'Comprobante_ImpresionArt3D_42.png');
});
