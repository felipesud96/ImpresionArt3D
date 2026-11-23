import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSalesAnalytics,catalogPriceComparison,analyticsDateRange} from '../public/sales-analytics.js';
import {salesAnalyticsMarkup} from '../public/sales-analytics-view.js';
import {makeDemoStore} from '../server/demo.js';
const date=new Date(2026,10,17);
const products=[
 {code:'A',baseCode:'BASE',name:'Esfera 7cm',price:2000,unitCost:400,active:true},
 {code:'B',baseCode:'BASE',name:'Esfera 10cm',price:4000,unitCost:900,active:true},
 {code:'BASE',name:'Esfera',price:0,isBase:true,active:true},
 {code:'C',name:'Portafotos',price:3000,unitCost:700,active:true}
];
const sales=[
 {row:6,date:'10/11/2026',status:'Entregado',payment:'Pagado',gross:6000,net:6000,packagingCost:300,
  items:[{code:'A',product:'Esfera 7cm',quantity:2,subtotal:4000,productionCost:800,unitPrice:2000},
   {code:'B',product:'Esfera 10cm',quantity:1,subtotal:2000,productionCost:700,unitPrice:2000}]},
 {row:7,date:'2026-11-11',status:'Por hacer',payment:'Pendiente',gross:3000,net:3000,
  cost:700,quantity:1,code:'C',product:'Portafotos',price:3000},
 {row:8,date:'12/11/2026',status:'Cancelado',gross:999999,net:999999,cost:0,quantity:50,code:'A',product:'Esfera 7cm'},
 {row:9,date:'15/10/2026',status:'Entregado',payment:'Pagado',gross:5000,net:4200,cost:1000,quantity:1,code:'A',product:'Esfera 7cm',price:5000}
];

test('Pedidos multiproducto se distribuyen por línea, sin duplicar pedidos, costos ni facturación',()=>{
 const m=buildSalesAnalytics(sales,products,{today:date,period:'30',group:'variant',sort:'units'});
 assert.equal(m.totals.orders,2);
 assert.equal(m.totals.units,4);
 assert.equal(m.totals.revenue,9000);
 assert.equal(m.totals.cost,2500);
 assert.equal(m.totals.profit,6500);
 assert.equal(m.rows.length,3);
 assert.equal(m.rows.find(x=>x.code==='A').revenue,4000);
 assert.equal(m.rows.find(x=>x.code==='A').cost,1000);
 assert.equal(m.rows.find(x=>x.code==='B').cost,800);
 assert.equal(m.rows.find(x=>x.code==='C').profit,2300);
 assert.equal(m.top[0].units,2);
});
test('La agrupación por producto principal suma tamaños y conserva ventas y utilidad',()=>{
 const m=buildSalesAnalytics(sales,products,{today:date,period:'30',group:'product',sort:'profit'});
 assert.equal(m.rows.length,2);
 const sphere=m.rows.find(x=>x.key==='BASE');
 assert.equal(sphere.units,3);
 assert.equal(sphere.orders,1);
 assert.equal(sphere.revenue,6000);
 assert.equal(sphere.cost,1800);
 assert.equal(sphere.profit,4200);
 assert.equal(m.rows[0].key,'BASE');
});
test('Filtrado por pagados, entregados y fecha histórica',()=>{
 const paid=buildSalesAnalytics(sales,products,{today:date,status:'paid'});
 assert.equal(paid.totals.orders,2);
 assert.equal(paid.totals.revenue,11000);
 const delivered=buildSalesAnalytics(sales,products,{today:date,status:'delivered'});
 assert.equal(delivered.totals.orders,2);
 const month=buildSalesAnalytics(sales,products,{today:date,period:'30'});
 assert.equal(month.totals.orders,2);
 const year=buildSalesAnalytics(sales,products,{today:date,period:'year'});
 assert.equal(year.totals.orders,3);
 assert.equal(year.totals.net,13200);
 const custom=buildSalesAnalytics(sales,products,{period:'custom',from:'2026-10-01',to:'2026-10-31'});
 assert.equal(custom.totals.orders,1);
 assert.equal(custom.totals.profit,3200);
});
test('Nunca se incluyen pedidos cancelados ni cotizaciones sin venta',()=>{
 const result=buildSalesAnalytics([...sales,{customer:'Marieta',status:'Borrador',gross:55000}],products,{today:date});
 assert.equal(result.totals.orders,3);
 assert.ok(result.totals.revenue<999999);
});
test('Costos históricos desconocidos se diferencian de costo cero y no se inventa utilidad',()=>{
 const m=buildSalesAnalytics([{row:9,date:'2026-11-12',status:'Entregado',gross:5000,net:5000,quantity:1,code:'A',product:'Esfera 7cm'}],products,{today:date});
 assert.equal(m.rows[0].cost,null);
 assert.equal(m.rows[0].profit,null);
 assert.equal(m.totals.profit,null);
});
test('IVA reduce utilidad estimada y los empaques se cuentan una sola vez',()=>{
 const m=buildSalesAnalytics([sales[0],sales[3]],products,{today:date,group:'variant',sort:'revenue'});
 assert.equal(m.totals.net,10200);
 assert.equal(m.totals.cost,2800);
 assert.equal(m.totals.profit,7400);
 assert.equal(m.totals.revenue,11000);
});
test('El filtro de fechas inválidas muestra advertencia y no datos engañosos',()=>{
 const m=buildSalesAnalytics(sales,products,{period:'custom',from:'2026-12-01',to:'2026-11-01'});
 assert.match(m.error,/Revisa las fechas/);
 assert.ok(analyticsDateRange({period:'custom',from:'2026-13-01',to:'2026-11-01'}).invalid);
});
test('Comparación teórica de catálogo usa costos actuales y omite recetas incompletas',()=>{
 const result=catalogPriceComparison([...products,{code:'D',name:'Nuevo',price:6000,unitCost:10,costIncomplete:true}]);
 assert.ok(result.some(x=>x.code==='A'&&x.profit===1600));
 assert.ok(result.some(x=>x.code==='D'&&x.cost===null));
 assert.ok(result.every(x=>x.code!=='BASE'));
});
test('La vista muestra rankings, filtros y diferencias entre ventas y precios actuales',()=>{
 const data={...makeDemoStore().snapshot(),dataBackend:'postgres'};
 const html=salesAnalyticsMarkup(data,{period:'all',status:'all',group:'variant',sort:'units'},{clp:n=>'$'+Math.round(n).toLocaleString('es-CL'),esc:s=>String(s).replaceAll('<','&lt;')});
 for(const word of ['Estadísticas de productos','Top de productos','Detalle del rendimiento','Costo vs. precio actual del catálogo','Últimos 90 días','Solo entregados','Mayor utilidad estimada'])assert.ok(html.includes(word),word);
 assert.match(html,/data-analytics-filter="period"/);
 assert.match(html,/data-analytics-filter="sort"/);
 assert.match(html,/Esfera navideña personalizada/);
 assert.match(html,/\$19\.500/);
});
test('Navegación integra el submódulo sin reemplazar Resultados ni Ahorro',()=>{
 const nav=readFileSync(new URL('../public/navigation.js',import.meta.url),'utf8');
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(nav,/\['estadisticas','Estadísticas'/);
 assert.match(nav,/\['finanzas','Resultados'\],\['calculadora','Calculadora de costos'\],\['caja','Caja 13 semanas'\],\['estadisticas','Estadísticas'\],\['ahorro','Ahorro'\]/);
 assert.match(app,/estadisticas:\(\)=>salesAnalyticsMarkup\(state,analyticsFilters/);
 assert.match(app,/data-analytics-filter/);
});
