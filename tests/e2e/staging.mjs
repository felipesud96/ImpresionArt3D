// Smoke tests de navegador contra servidor DEMO_MODE=true.
// Nunca solicita credenciales, Supabase, Cloudinary ni acceso al entorno real.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
const origin=process.env.E2E_URL||'http://127.0.0.1:10000';
mkdirSync('artifacts',{recursive:true});
const errors=[];
const browser=await chromium.launch({headless:true});
const start=async({mobile=false,mockPostgres=false}={})=>{
 const context=await browser.newContext({
  viewport:mobile?{width:390,height:844}:{width:1280,height:900},
  deviceScaleFactor:1,
  serviceWorkers:'block' // Las respuestas ficticias no deben ocultarse detrás de la caché PWA.
 });
 const page=await context.newPage();
 let confirmedSlicer=null;
 page.on('pageerror',err=>errors.push(err.message));
 if(mockPostgres)await page.route('**/api/state*',async route=>{
  const response=await route.fetch();
  const state=await response.json();
  state.dataBackend='postgres';
  state.features={...(state.features||{}),packaging:true,extraStorage:true};
  state.commercial={publicCodes:[],publicPhone:'',contacts:{},printers:[]};
  state.quoteDrafts=[
   {id:'Q-TEST',customer:'Prueba',status:'Enviada',code:'DEMO-001',updatedAt:'2026-11-01T10:00:00Z',total:4500}
  ];
  const selected=state.sales.find(x=>!['Cancelado','Entregado'].includes(x.status));
  if(selected){
   selected.recipeSnapshots=[{line:0,code:selected.code,version:1,recipe:{hours:1},chosenColors:selected.colors,quantity:selected.quantity}];
   state.productionTracking=[{orderRow:selected.row,client:selected.client,product:selected.product,
    code:selected.code,status:selected.status,quantity:selected.quantity,
    estimatedHours:2,estimatedGrams:20,estimatedCost:900,
    actualHours:confirmedSlicer?2:0,actualGrams:confirmedSlicer?20:0,
    failedUnits:0,actualCost:null,observations:confirmedSlicer?[confirmedSlicer]:[]}];
  }
  state.packaging={enabled:true,items:[
   {code:'BAG-1',kind:'empaque',name:'Bolsa celofán 10 × 15',unitCost:14,available:50,active:true},
   {code:'MAG-1',kind:'insumo',name:'Imán redondo',unitCost:100,available:10,active:true}
  ],purchases:[],assignments:[]};
  await route.fulfill({response,contentType:'application/json',body:JSON.stringify(state)});
 });
 await page.goto(origin+'/#catalogo',{waitUntil:'domcontentloaded'});
 await page.locator('#catalogBrowse').waitFor({timeout:20000});
 await page.locator('[data-action="new-product"]').click();
 await page.locator('#recordForm[data-kind="product"]').waitFor({timeout:10000});
 return {context,page,markSlicerConfirmed:x=>{confirmedSlicer=x}};
};
try{
 const desktop=await start();
 const page=desktop.page,form=page.locator('#recordForm');
 assert.equal(await page.locator('.product-recipe-row').count(),3);
 assert.equal(await page.locator('.product-recipe-row').nth(1).isVisible(),false);
 await page.getByRole('button',{name:'Agregar otra parte'}).click();
 assert.equal(await page.locator('.product-recipe-row').nth(1).isVisible(),true);
 await page.getByRole('button',{name:'Quitar última parte'}).click();
 assert.equal(await page.locator('.product-recipe-row').nth(1).isVisible(),false);
 assert.equal(await page.locator('.product-recipe-row').nth(1).locator('select').isDisabled(),true);
 // Prueba un guardado real, exclusivamente en la sesión ficticia.
 await form.locator('[name="code"]').fill('SMOKE-E2E-01');
 await form.locator('[name="name"]').fill('Producto de prueba aislada');
 await form.locator('[name="price"]').fill('3500');
 await form.locator('[name="hours"]').fill('1');
 await form.locator('[name="color0"]').selectOption('Blanco');
 await form.locator('[name="grams0"]').fill('10');
 await page.screenshot({path:'artifacts/demo-desktop-form.png',fullPage:true});
 await form.locator('button[type="submit"]').click();
 await page.locator('#recordForm').waitFor({state:'detached',timeout:10000});
 const response=await page.request.get(origin+'/api/state');
 assert.equal(response.ok(),true);
 const state=await response.json();
 assert.ok(state.products.some(p=>p.code==='SMOKE-E2E-01'),
  'El formulario debe guardar el producto nuevo únicamente en DEMO.');
 await desktop.context.close();
 // Vitrina pública: la sesión anónima jamás recibe el estado privado.
 const publicContext=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
 const publicPage=await publicContext.newPage();
 publicPage.on('pageerror',err=>errors.push(err.message));
 await publicPage.goto(origin+'/catalogo-publico.html',{waitUntil:'domcontentloaded'});
 await publicPage.locator('#products').waitFor({timeout:10000});
 const responsePublic=await publicPage.request.get(origin+'/api/public/catalog');
 assert.equal(responsePublic.status(),200);
 const publicJson=await responsePublic.json();
 assert.equal(publicJson.total,0,'La tienda no puede mostrar productos sin autorización explícita');
 assert.equal(Object.hasOwn(publicJson,'sales'),false);
 await publicPage.screenshot({path:'artifacts/phase3-public-catalog.png',fullPage:true});
 await publicContext.close();

 const mobile=await start({mobile:true,mockPostgres:true});
 const p=mobile.page;
 assert.equal(await p.locator('[name="packCode"]').count(),1);
 assert.ok((await p.locator('[name="packCode"] option').allTextContents()).some(v=>v.toLocaleLowerCase('es-CL').includes('celofán')));
 assert.equal(await p.locator('input[name="magnets"]').count(),0,'El imán no es un campo obligatorio.');
 const optional=p.locator('.product-optional-section');
 assert.equal(await optional.count(),2);
 assert.equal(await optional.first().locator('.product-section-fields').isVisible(),false);
 await optional.first().locator('input[type="checkbox"]').first().check();
 assert.equal(await optional.first().locator('.product-section-fields').isVisible(),true);
 assert.equal(await p.locator('[name="optionalSupplyCode"]').isEnabled(),true);
 await optional.nth(1).locator('input[type="checkbox"]').first().check();
 assert.equal(await p.locator('[name="customLabel0"]').isEnabled(),true);
 await p.locator('#addFixedMaterial').click();
 await p.locator('[data-fixed-material-row] select').selectOption('MAG-1');
 const geom=await p.evaluate(()=>{
  const panel=document.querySelector('.product-editor-modal');
  const editor=document.querySelector('#fixedMaterialEditor');
  return {width:innerWidth,panelRight:panel?.getBoundingClientRect().right,
   panelLeft:panel?.getBoundingClientRect().left,editorRight:editor?.getBoundingClientRect().right};
 });
 assert.ok(geom.panelRight<=geom.width+2&&geom.panelLeft>=-2,
  'El modal de producto debe caber en el teléfono: '+JSON.stringify(geom));
 assert.ok(geom.editorRight<=geom.width+2,
  'Los insumos no deben desbordar el teléfono: '+JSON.stringify(geom));
 await p.screenshot({path:'artifacts/demo-mobile-materials.png',fullPage:true});
 // Fase 2: cerrar primero el modal; un cambio de hash no debe hacerse detrás de él.
 await p.locator('#modalOverlay [data-modal-close]').first().click();
 await p.locator('#modalOverlay').waitFor({state:'detached'});
 await p.goto(origin+'/#inventario',{waitUntil:'domcontentloaded'});
 await p.locator('[data-replenishment="leadDays"]').waitFor({timeout:10000});
 await p.locator('[data-replenishment="leadDays"]').selectOption('30');
 assert.equal(await p.locator('[data-replenishment="leadDays"]').inputValue(),'30');
 await p.goto(origin+'/#caja',{waitUntil:'domcontentloaded'});
 await p.locator('[data-cash-scenario="openingCash"]').waitFor({timeout:10000});
 assert.equal(await p.locator('.phase2-table tbody tr').count(),13);
 await p.locator('[data-cash-scenario="openingCash"]').fill('20000');
 await p.locator('[data-cash-scenario="openingCash"]').dispatchEvent('change');
 assert.equal(await p.locator('[data-cash-scenario="openingCash"]').inputValue(),'20000');
 await p.screenshot({path:'artifacts/phase2-mobile-cash.png',fullPage:true});
 await p.goto(origin+'/#produccion',{waitUntil:'domcontentloaded'});
 // El tablero es la primera sección; el seguimiento es compacto y está al final.
 const tracking=p.locator('[data-production-tracking]');
 await tracking.waitFor({timeout:10000});
 assert.equal(await tracking.getAttribute('open'),null);
 const order=await p.evaluate(()=>{
  const board=document.querySelector('[data-production-board]');
  const tracking=document.querySelector('[data-production-tracking]');
  return board&&tracking&&Boolean(board.compareDocumentPosition(tracking)&Node.DOCUMENT_POSITION_FOLLOWING);
 });
 assert.equal(order,true,'La línea de producción debe estar antes del seguimiento');
 await tracking.locator('summary.phase2-tracking-summary').click();
 assert.equal(await tracking.getAttribute('open'),'');
 // Fase 2.1: el usuario acepta la duración y el consumo previstos, sin escribirlos.
 let confirmedRequest=null;
 await p.route('**/api/production/confirm-plan',async route=>{
  confirmedRequest=route.request().postDataJSON();
  mobile.markSlicerConfirmed({
   id:'slicer-e2e-1',orderRow:confirmedRequest.orderRow,source:'slicer-confirmed',
   actualHours:2,actualGrams:20,estimatedHoursAtConfirmation:2,estimatedGramsAtConfirmation:20,
   actualCost:null,failedUnits:0,date:'2026-11-18'
  });
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,record:{id:'slicer-e2e-1'}})});
 });
 p.on('dialog',dialog=>dialog.accept());
 await p.locator('[data-action="production-confirm-plan"]').first().click();
 await p.locator('[data-tracking-pending-count]').getByText('Todo al día').waitFor({timeout:12000});
 assert.ok(confirmedRequest.orderRow>0);
 assert.ok(confirmedRequest.requestKey?.length>=8);
 assert.equal(confirmedRequest.actualHours,undefined);
 assert.equal(confirmedRequest.actualGrams,undefined);
 assert.equal(await p.locator('[data-action="production-confirm-plan"]').count(),0);
 assert.equal(await p.locator('[data-tracking-pending-list] .phase2-ticket').count(),0);
 assert.equal(await tracking.getAttribute('open'),'','El desplegable mantiene su estado tras confirmar');
 const historical=p.locator('[data-production-history]');
 await historical.locator('summary').click();
 await historical.locator('.phase2-ticket').first().waitFor({timeout:10000});
 assert.equal(await historical.locator('.phase2-ticket').count(),1,'El pedido confirmado sigue en el historial');
 await p.screenshot({path:'artifacts/production-slicer-confirmed-mobile.png',fullPage:true});
 const observation=historical.locator('button[data-action="production-observation"]').first();
 await observation.waitFor({timeout:10000});
 await observation.click();
 await p.locator('#recordForm[data-kind="production-observation"]').waitFor();
 let savedObservation=null;
 await p.route('**/api/production/observations',async route=>{
  savedObservation=route.request().postDataJSON();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,record:{id:'mock-observation'}})});
 });
 await p.locator('#recordForm [name="actualHours"]').fill('1.25');
 await p.locator('#recordForm [name="actualGrams"]').fill('24');
 await p.locator('#recordForm [name="failedUnits"]').fill('1');
 await p.screenshot({path:'artifacts/phase2-mobile-production.png',fullPage:true});
 await p.locator('#recordForm button[type="submit"]').click();
 await p.locator('#recordForm').waitFor({state:'detached',timeout:12000});
 assert.equal(savedObservation.actualHours,1.25);
 assert.equal(savedObservation.actualGrams,24);
 assert.equal(savedObservation.failedUnits,1);
 assert.ok(savedObservation.requestKey?.length>=8);
 assert.equal(savedObservation.actualCost,null);
 // CRM: crear un seguimiento comercial manual sin contactar a nadie.
 await p.goto(origin+'/#clientes',{waitUntil:'domcontentloaded'});
 await p.locator('.phase3-stats').waitFor({timeout:10000});
 await p.locator('button[data-action="crm-contact"]').first().click();
 await p.locator('#recordForm[data-kind="crm-contact"]').waitFor();
 let crmSaved=null;
 await p.route('**/api/commercial/contacts',async route=>{
  crmSaved=route.request().postDataJSON();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,record:crmSaved})});
 });
 await p.locator('#recordForm [name="channel"]').selectOption('Instagram');
 await p.locator('#recordForm [name="followUpDate"]').fill('2026-11-25');
 await p.locator('#recordForm [name="note"]').fill('Seguimiento de prueba, sin enviar mensajes');
 await p.screenshot({path:'artifacts/phase3-mobile-crm.png',fullPage:true});
 await p.locator('#recordForm button[type="submit"]').click();
 await p.locator('#recordForm').waitFor({state:'detached',timeout:12000});
 assert.equal(crmSaved.channel,'Instagram');
 assert.equal(crmSaved.marketingConsent,false);
 // Catálogo: ninguna ficha se publica por defecto.
 await p.goto(origin+'/#catalogo',{waitUntil:'domcontentloaded'});
 await p.locator('#savePublicCatalogPhone').waitFor({timeout:10000});
 await p.locator('button[data-action="catalog-detail"]').first().click();
 await p.locator('[data-detail-action="toggle-public-product"]').waitFor();
 assert.match(await p.locator('[data-detail-action="toggle-public-product"]').textContent(),/Mostrar en catálogo público/);
 await p.locator('#modalOverlay [data-modal-close]').first().click();
 await p.locator('#modalOverlay').waitFor({state:'detached'});
 // La flota es de registro manual: no se envían órdenes a una impresora.
 await p.goto(origin+'/#produccion',{waitUntil:'domcontentloaded'});
 await p.locator('button[data-action="fleet-printer"]').first().click();
 await p.locator('#recordForm[data-kind="fleet-printer"]').waitFor();
 let printerSaved=null;
 await p.route('**/api/commercial/printers',async route=>{
  printerSaved=route.request().postDataJSON();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,record:printerSaved})});
 });
 await p.locator('#recordForm [name="name"]').fill('Impresora de prueba');
 await p.locator('#recordForm [name="model"]').fill('Ender-3 V3 KE');
 await p.locator('#recordForm [name="hours"]').fill('120');
 await p.screenshot({path:'artifacts/phase3-mobile-printers.png',fullPage:true});
 await p.locator('#recordForm button[type="submit"]').click();
 await p.locator('#recordForm').waitFor({state:'detached',timeout:12000});
 assert.equal(printerSaved.hours,120);
 // Cerrar interceptores antes de destruir el contexto evita fallos espurios
 // de route.fetch cuando la SPA aún actualiza datos después de guardar.
 await p.unrouteAll({behavior:'ignoreErrors'});
 await mobile.context.close();
 assert.deepEqual(errors,[],'No deben existir errores de JavaScript en las pantallas probadas.');
 console.log('STAGING E2E OK: catálogo, producto, costo, receta progresiva, extras, imanes y móvil');
}finally{await browser.close()}
