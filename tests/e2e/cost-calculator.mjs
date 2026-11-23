// Ensayo integral de la calculadora sobre datos falsos: cero compras o pedidos reales.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';

mkdirSync('artifacts',{recursive:true});
const origin=process.env.E2E_URL||'http://127.0.0.1:10000';
const browser=await chromium.launch({headless:true});
try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({
   viewport:mobile?{width:390,height:844}:{width:1280,height:900},
   serviceWorkers:'block'
  });
  const page=await context.newPage();
  const pageErrors=[],writes=[];
  page.on('pageerror',err=>pageErrors.push(err.message));
  page.on('request',req=>{if(req.method()!=='GET'&&req.url().includes('/api/items'))writes.push(req.url())});
  let saved=null,colorName='';
  await page.route('**/api/state*',async route=>{
   const response=await route.fetch();
   const state=await response.json();
   state.dataBackend='postgres';state.features={...(state.features||{}),extraStorage:true};
   state.energy={averageWatts:150,tariffs:[{effectiveFrom:'2026-11-01T00:00:00Z',clpPerKwh:200}]};
   state.settings={...(state.settings||{}),iva:.19};
   state.inventory=(state.inventory||[]).map(x=>({...x,costPerGram:20}));
   colorName=state.inventory.find(x=>x.color)?.color||'';
   state.packaging={enabled:true,items:[
    {code:'BAG-1',name:'Bolsa celofán',kind:'empaque',active:true,unitCost:14,available:500},
    {code:'MAG-1',name:'Imán',kind:'insumo',active:true,unitCost:100,available:100}
   ],purchases:[],assignments:[]};
   state.costSimulations=saved?[saved]:[];
   await route.fulfill({response,contentType:'application/json',body:JSON.stringify(state)});
  });
  await page.route('**/api/cost-simulations',async route=>{
   if(route.request().method()!=='POST')throw Error('Método de ensayo inesperado.');
   const input=route.request().postDataJSON().input;
   saved={id:'calc-demo-saved-001',input,updatedAt:'2026-11-23T12:00:00Z',
    snapshot:{recommended:3500,unitCost:1754,quantityCost:3508}};
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,record:saved})});
  });
  await page.goto(origin+'/#calculadora',{waitUntil:'domcontentloaded'});
  const form=page.locator('#costCalculatorForm');
  await form.waitFor({timeout:20000});
  assert.ok(colorName,'El demo debe tener filamentos para probar el cálculo.');
  await form.locator('[name="title"]').fill('Nuevo marco 3D');
  await form.locator('[name="color"]').selectOption(colorName);
  await form.locator('[name="grams"]').fill('50');
  await form.locator('[name="hours"]').fill('3');
  await form.locator('[name="quantity"]').fill('2');
  await form.locator('[name="laborCost"]').fill('300');
  await form.locator('[name="otherCost"]').fill('150');
  await form.locator('[name="margin"]').fill('40');
  await form.locator('[name="candidatePrice"]').fill('3500');
  await form.locator('[name="boleta"]').check();
  await page.locator('#costCalcAddMaterial').click();
  await page.locator('[data-material-row]').first().locator('[name="materialCode"]').selectOption('BAG-1');
  await page.locator('#costCalcAddMaterial').click();
  await page.locator('[data-material-row]').nth(1).locator('[name="materialCode"]').selectOption('MAG-1');
  await page.locator('[data-material-row]').nth(1).locator('[name="materialQty"]').fill('2');
  await page.locator('#costCalcResult .costcalc-recommend strong').waitFor({timeout:10000});
  const price=await page.locator('#costCalcResult .costcalc-recommend strong').textContent();
  assert.match(price,/3\.500/);
  assert.match(await page.locator('.costcalc-total strong').textContent(),/1\.754/);
  assert.equal(await page.locator('#costCalcSave').isDisabled(),false);
  // Comparar precios no provoca cambios de inventario o pedidos.
  await page.locator('[data-calc-price]').first().click();
  assert.ok(Number(await form.locator('[name="candidatePrice"]').inputValue())>0);
  await form.locator('[name="candidatePrice"]').fill('3500');
  // Ningún precio se inventa cuando falta la tarifa.
  await form.locator('[name="tariff"]').fill('');
  assert.equal(await page.locator('#costCalcSave').isDisabled(),true);
  await form.locator('[name="tariff"]').fill('200');
  assert.equal(await page.locator('#costCalcSave').isDisabled(),false);
  await page.locator('#costCalcSave').click();
  await page.locator('#costCalcSavedList [data-calc-load]').waitFor({timeout:12000});
  assert.equal(saved.input.title,'Nuevo marco 3D');
  assert.equal(saved.input.materials.length,2);
  await page.locator('[data-calc-load]').click();
  // Hay costos manuales: el editor muestra una advertencia que se debe aceptar.
  page.on('dialog',dialog=>dialog.accept());
  await page.locator('#costCalcCreate').click();
  const productForm=page.locator('#recordForm[data-kind="product"]');
  await productForm.waitFor({timeout:10000});
  assert.equal(await productForm.locator('[name="name"]').inputValue(),'Nuevo marco 3D');
  assert.equal(await productForm.locator('[name="price"]').inputValue(),'3500');
  assert.equal(await productForm.locator('[name="hours"]').inputValue(),'3');
  assert.equal(await productForm.locator('[name="grams0"]').inputValue(),'50');
  assert.equal(await productForm.locator('[name="packCode"]').inputValue(),'BAG-1');
  assert.equal(await productForm.locator('[data-fixed-material-row]').count(),1);
  assert.equal(await productForm.locator('[data-fixed-code]').inputValue(),'MAG-1');
  assert.deepEqual(writes,[],'Nunca guardar producto o modificar stock por usar la calculadora.');
  await page.locator('#modalOverlay [data-modal-close]').first().click();
  const geom=await page.evaluate(()=>{
   const width=innerWidth,documentWidth=document.documentElement.scrollWidth;
   const panel=document.querySelector('.costcalc-layout');
   return {width,documentWidth,right:panel?.getBoundingClientRect().right||0};
  });
  assert.ok(geom.documentWidth<=geom.width+2&&geom.right<=geom.width+2,
   'El cálculo no debe desbordar horizontalmente: '+JSON.stringify(geom));
  await page.screenshot({path:'artifacts/cost-calculator-'+(mobile?'mobile':'desktop')+'.png',fullPage:true});
  assert.deepEqual(pageErrors,[]);
  await page.unrouteAll({behavior:'ignoreErrors'});
  await context.close();
 }
 console.log('CALCULADORA E2E OK: margen, IVA, materiales, costos incompletos, guardado, producto precargado y móvil');
}finally{await browser.close()}
