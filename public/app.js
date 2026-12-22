import {historyMarkup,filterChanges} from './history-views.js';
import {homeMarkup} from './home-views.js';
import {productionPage,inventoryOverview,customersPage} from './boards.js';
import {costCalculatorPage,bindCostCalculator} from './cost-calculator-view.js';
import {customRequestsPanel,bindCustomRequests} from './custom-requests-admin.js';
import {defaultCostDraft} from './cost-calculator.js';
import {customerGrowthMarkup,crmContactModal,adminPublicCatalogMarkup,
 fleetOverviewMarkup,fleetPrinterModal} from './phase3-views.js';
import {productionTrackingMarkup,productionObservationModal,productionWorkOrderModal,replenishmentMarkup,cashflowMarkup} from './phase2-views.js';
import {bindOptionalSection,bindRecipeParts,bindFormValidation} from './form-experience.js';
import {purchaseLinesMarkup,bindPurchaseLines,readPurchaseLines} from './purchase-lines.js';
import {sizeTableMarkup,bindSizeTable,readSizeRows,cleanGroupName} from './size-table.js';
import {nameReliefSectionMarkup,readNameRelief,bindNameReliefEditor} from './name-relief-editor.js';
import {validateCrealityPanelUrl,CREALITY_CLOUD_HOME} from './creality-cloud.js';
import {installmentPlan,describeInstallments} from './installments.js';
import {productCodeFromName} from './product-code-suggest.js';
import {NAV,MODULES,tabForRoute,STOCK_SECTIONS,moduleForRoute,moduleTabs,mainModuleNavigation,moduleNavigationGroups} from './navigation.js';
import {financeMonth,monthIdOf,pendingPayments,actionTasks,customerOrders,productProfitability,comprehensiveSearchItems,groupPurchasesByMaterial,normalized} from './experience.js';
import {enhanceMultiOrderStepper} from './order-stepper.js';
import {taskCenterMarkup,orderListTable,filamentListTable,purchaseListTable,clientListTable,clientDetailMarkup,profitabilityMarkup,financeExpensesMarkup} from './experience-views.js'
import {BUSINESS_EXPENSE_CATEGORIES} from './expense-categories.js';
import {renderStorageSettings,bindStorageSettings} from './storage-ui.js';
import {searchResults} from './search.js';
import {saveAndRefresh} from './save-flow.js';
import {multiQuotationData,downloadQuotePng,quotationData,quoteSvg,quotePngBlob,downloadPreparedQuotePng,sharePreparedQuotePng,DEFAULT_QUOTE_THANKS,DEFAULT_QUOTE_PAYMENT} from './quote-image.js';
import {saleReceiptSvg,saleReceiptPng,downloadSaleReceipt,shareSaleReceipt} from './sale-receipt.js';
import {optionalSupplyFor} from './optional-supply.js';
import {fixedSuppliesMarkup,bindFixedSupplies,readFixedSupplies,isLegacyFixedSupply,packagingChoices} from './fixed-material-ui.js';
import {quoteDraftValidate,saveQuoteDraftList,setQuoteDraftStatus,removeQuoteDraft,readLocalQuotes,writeLocalQuotes} from './quote-drafts.js';
import {quoteDraftsMarkup} from './quote-draft-views.js';
import {salesAnalyticsMarkup} from './sales-analytics-view.js';
import {cfoAnalyticsMarkup,cfoOperationModal} from './cfo-analytics-view.js';
import {localOperations,writeOperations,updateOperations,operationLocalKey} from './cfo-analytics.js';
import {compactCatalog,productDetail} from './catalog.js';
import {orderGroupingToolbar,groupedOrderCard} from './order-group-cards.js';
import {sizeGroupWizardMarkup,bindSizeGroupWizard,readSizeGroupWizard} from './size-group-wizard.js';
import {enhanceOrderWizard,updateOrderSummary,saveOrderDraft,clearOrderDraft} from './wizard.js';
import {renderMultiOrderForm,bindMultiOrderForm,serializeMultiOrderForm,summarizeOrderItemColors,
 renderOrderPricingForm,bindOrderPricingForm,serializeOrderPricingForm} from './order-lines.js';
import {filamentSpool} from './filament-spool.js';
import {displayFilamentHex,FILAMENT_COLOR_GROUPS,FILAMENT_FINISHES} from './filament-colors.js';
import {filamentToneMarkup,bindFilamentTonePicker} from './filament-color-ui.js';
const symbols={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
 layers:'<path d="m12 2 9 5-9 5-9-5 9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5"/>',
 shopping:'<path d="M6 2h12l1 4H5l1-4ZM5 6l-2 3v12h18V9l-2-3M9 21v-8h6v8"/>',
 package:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10"/>',
 wallet:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18m-7 4h4"/>',
 chart:'<path d="M3 20V4m0 16h18M7 16l4-6 4 3 5-8"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m19 13 2 1-2 4-2-1-2 2-1 2h-4l-1-2-2-2-2 1-2-4 2-1v-3l-2-1 2-4 2 1 2-2 1-2h4l1 2 2 2 2-1 2 4-2 1z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 arrow:'<path d="m5 12 14 0m-6-6 6 6-6 6"/>',
 chevron:'<path d="m9 18 6-6-6-6"/>',
 'chevron-down':'<path d="m6 9 6 6 6-6"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 refresh:'<path d="M20 11a8 8 0 0 0-14-5l-2 2m0-5v5h5M4 13a8 8 0 0 0 14 5l2-2m0 5v-5h-5"/>',
 'refresh-cw':'<path d="M20 11a8 8 0 0 0-14-5L4 8m0-5v5h5m-5 5a8 8 0 0 0 14 5l2-2m0 5v-5h-5"/>',
 'trending-up':'<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
 coins:'<circle cx="12" cy="12" r="9"/><path d="M15 9a3 3 0 0 0-3-2 3 3 0 0 0 0 6 3 3 0 1 1-3 4M12 5v14"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
 check:'<path d="m5 12 5 5L20 7"/>',
 close:'<path d="M18 6 6 18M6 6l12 12"/>',
 alert:'<path d="M12 3 2 21h20L12 3ZM12 9v5m0 4h.01"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7m0-11h.01"/>',
 sparkles:'<path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3ZM4 19l2 2 2-2m10-1 2 3"/>',
 gift:'<rect x="3" y="10" width="18" height="11" rx="2"/><path d="M2 7h20v3H2zm10 0v14M12 7C6 7 5 5 6 3s6 1 6 4Zm0 0c6 0 7-2 6-4s-6 1-6 4Z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 edit:'<path d="M12 19h9M14 5l5 5M4 20l4-1 12-12-3-3L5 16l-1 4Z"/>',
 droplet:'<path d="M12 2s-8 9-8 13a8 8 0 0 0 16 0c0-4-8-13-8-13Z"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
 print:'<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6v-7Zm12-2h.01"/>'
};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${symbols[name]||symbols.package}</svg>`;
document.querySelectorAll('[data-symbol]').forEach(e=>e.innerHTML=icon(e.dataset.symbol));
let customData={requests:[],settings:null},studioLoaded=false,studioLoading=false;
let customerSegment='todos',financeSel='actual';let state=null,csrf='',mode='demo',currentPage='inicio',filter='Por hacer',search='',monthIndex=0,busy=false,lastQuote=null,quotePreset=null,pendingSearch='',favoriteCodes=new Set(),catalogCategory='Todas',catalogPage=1,catalogShowArchived=false,groupingOrders=false,selectedOrderRows=new Set(),materialType='insumo',productionFilter='Todos',analyticsFilters={period:'all',status:'all',group:'product',sort:'units',from:'',to:''},cfoScenario={},activeQuoteDraftId='',pendingAcceptedQuoteId='';
const LIST_MODE_KEY='impresionart3d_view_mode_v2';
// Escenarios locales para recomendaciones; nunca se contabilizan como movimientos.
let replenishmentParams={leadDays:14,coverDays:30};
let productionTrackingExpanded=false,productionHistoryExpanded=false;
const pendingSlicerConfirmations=new Map();
let cashScenario={openingCash:0,weeklyOutflow:0,collectionRate:70};
let costCalculatorDraft=null,costCalculatorSavedId='';
function seedFromCostDraft(input,estimate){
 const materials=(state.packaging?.items||[]).filter(x=>x.active!==false);
 const chosen=(input.materials||[]).map(x=>({entry:x,record:materials.find(y=>y.code===x.code)}));
 const pack=chosen.find(x=>x.record?.kind!=='insumo'&&x.record);
 return {
  name:input.title||'',price:input.candidatePrice>0?input.candidatePrice:estimate.recommended,hours:input.hours,
  colors:[{color:input.color,grams:input.grams}],allowedColors:[input.color],
  defaultPackaging:pack?{code:pack.entry.code,quantityPerUnit:Number(pack.entry.quantity)}:null,
  fixedSupplies:chosen.filter(x=>x.record?.kind==='insumo').map(x=>({
   code:x.entry.code,quantityPerUnit:Number(x.entry.quantity)
  }))
 };
}
function bindCostCalculatorPage(){
 if(currentPage!=='calculadora')return;
 bindCostCalculator($('#main'),state,{esc,clp,
  onDraft:(input,refresh=false,id='')=>{
   costCalculatorDraft=input;
   if(refresh){costCalculatorSavedId=id;render();}
  },
  onSave:async input=>{
   if(state.dataBackend!=='postgres')return toast('Guardar simulaciones requiere PostgreSQL.',true);
   const savedId=costCalculatorSavedId;
   const url=savedId?'/api/cost-simulations/'+encodeURIComponent(savedId):'/api/cost-simulations';
   const result=await mutation(url,savedId?'PATCH':'POST',{input});
   if(result)costCalculatorSavedId=result.record?.id||savedId;
  },
  onRemove:async id=>{
   if(!confirm('¿Eliminar esta simulación? No se modificarán productos ni pedidos.'))return;
   const result=await mutation('/api/cost-simulations/'+encodeURIComponent(id),'DELETE',{});
   if(result&&costCalculatorSavedId===id)costCalculatorSavedId='';
  },
  onCreate:(input,estimate)=>{
   if(input.candidatePrice>0&&estimate.candidateProfit?.contribution<0&&
      !confirm('El precio que elegiste está bajo el costo estimado. ¿Aun así quieres abrir la ficha de producto con ese precio?'))return;
   if(input.manualGramCost!==null||input.laborCost||input.otherCost||input.scrapRate){
    if(!confirm('La receta del Catálogo guardará gramos, horas, insumos, empaque y el precio elegido. Los costos manuales por gramo, mano de obra, otros costos y provisión por fallas NO se incorporan automáticamente a la receta de costos. ¿Continuar y revisar la ficha?'))return;
   }
   openModal('product',{costPreset:seedFromCostDraft(input,estimate)});
  }
 });
}
try{
 const saved=JSON.parse(localStorage.getItem('i3d_phase2_cash_scenario_v1')||'null');
 if(saved&&typeof saved==='object')
  for(const key of Object.keys(cashScenario))if(Number.isFinite(Number(saved[key])))cashScenario[key]=Number(saved[key]);
}catch{}
const tableViews=new Set(['pedidos','filamentos','compras','clientes']);
let listModes={};try{listModes=JSON.parse(localStorage.getItem(LIST_MODE_KEY)||'{}')||{}}catch{}
const viewMode=route=>listModes[route]==='table'?'table':'cards';
const viewModeControls=route=>tableViews.has(route)?`<div class="view-toggle" role="group" aria-label="Cambiar presentación"><button type="button" data-action="set-view-mode" data-route="${route}" data-mode="cards" class="${viewMode(route)==='cards'?'selected':''}" aria-pressed="${viewMode(route)==='cards'}">▦ Tarjetas</button><button type="button" data-action="set-view-mode" data-route="${route}" data-mode="table" class="${viewMode(route)==='table'?'selected':''}" aria-pressed="${viewMode(route)==='table'}">☷ Tabla</button></div>`:'';
const $=selector=>document.querySelector(selector);
const CREALITY_PANEL_KEY='pive_creality_cloud_panel_url';
function getCrealityPanelUrl(){
 try{return validateCrealityPanelUrl(localStorage.getItem(CREALITY_PANEL_KEY)||'')}
 catch{return CREALITY_CLOUD_HOME;}
}
function configureCrealityLink(){
 const raw=prompt('Pega la dirección HTTPS de la página de tu impresora en Creality Cloud. No incluyas parámetros, tokens ni contraseñas. Deja vacío para usar la página principal:',getCrealityPanelUrl());
 if(raw===null)return;
 try{
  const url=validateCrealityPanelUrl(raw);
  if(url===CREALITY_CLOUD_HOME)localStorage.removeItem(CREALITY_PANEL_KEY);
  else localStorage.setItem(CREALITY_PANEL_KEY,url);
  toast('Enlace de Creality Cloud guardado en este dispositivo.');
  render();
 }catch(e){toast(e.message,true);}
}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clp=v=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(Number(v)||0);
const amount=v=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:1}).format(Number(v)||0);
const percentage=v=>new Intl.NumberFormat('es-CL',{style:'percent',maximumFractionDigits:1}).format(Number(v)||0);
const viewHelpers=()=>({pageHead,icon,esc,amount,clp,pill,viewMode,viewModeControls});
const favoriteStorageKey='impresionart3d_favorites_v1';
try{favoriteCodes=new Set(JSON.parse(localStorage.getItem(favoriteStorageKey)||'[]'))}catch{}
const valueNumber=v=>Number(v)||0;
const hasValue=x=>x!==''&&x!==null&&x!==undefined;
function today(){const d=new Date(),z=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`}
function dateToInput(value){let s=String(value||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;if(/^\d{2}\/\d{2}\/\d{4}$/.test(s)){let [d,m,y]=s.split('/');return `${y}-${m}-${d}`}return today()}
function dateDisplay(value){const s=String(value||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s)){const [y,m,d]=s.split('-');return `${d}/${m}/${y}`}return s||'—'}
function shortDate(value){let s=dateDisplay(value);return /^\d{2}\/\d{2}\/\d{4}$/.test(s)?s.substring(0,5):s}
function monthName(key){const s=String(key||'');if(!s)return 'Mes';if(/^\d{4}-\d{2}/.test(s)){const [year,month]=s.split('-');return new Intl.DateTimeFormat('es-CL',{month:'short'}).format(new Date(Number(year),Number(month)-1,1)).replace('.','')}if(/^\d{2}\/\d{2}\/\d{4}/.test(s)){return ['ene','feb','mar','abr','may','jun','jul','ago','sept','oct','nov','dic'][Number(s.slice(3,5))-1]||s}return s.split(' ')[0].replace('.','')}
const swatch=name=>displayFilamentHex(name,(state?.inventory||[]).find(item=>item.color===name)?.colorHex);
const dot=c=>`<span class="color-dot" style="--swatch:${swatch(c)}" title="${esc(c)}"></span>`;
const productVisual=(product,className='product-visual')=>product?.imageUrl?`<div class="${className} has-image"><img src="${esc(product.imageUrl)}" alt="${esc(product.name||product.code||'Producto')}"></div>`:`<div class="${className}">${icon('package')}</div>`;
const sectionHref=k=>`href="#${k}"`;
const quoteDraftsList=()=>state?.dataBackend==='postgres'?(state.quoteDrafts||[]):readLocalQuotes(localStorage);
async function saveQuoteDraftFromValues(values){
 const source=quoteDraftsList();
 const previous=source.find(x=>x.id===values.id);
 const input={...previous,...values,status:previous?.status||values.status||'Borrador'};
 if(state?.dataBackend==='postgres'){
  const path=previous?'/api/quote-drafts/'+encodeURIComponent(previous.id):'/api/quote-drafts';
  const result=await api(path,{method:previous?'PATCH':'POST',data:input});
  state.quoteDrafts=saveQuoteDraftList(source,result.record).items;
  return result.record;
 }
 const next=saveQuoteDraftList(source,input);
 writeLocalQuotes(localStorage,next.items);
 return next.entry;
}
async function quoteDraftStatus(id,status,orderRow=null){
 const items=quoteDraftsList();
 if(state?.dataBackend==='postgres'){
  const result=await api('/api/quote-drafts/'+encodeURIComponent(id)+'/status',{method:'PATCH',data:{status,orderRow}});
  state.quoteDrafts=setQuoteDraftStatus(items,id,status,{orderRow});
  return result.record;
 }
 const list=setQuoteDraftStatus(items,id,status,{orderRow});
 writeLocalQuotes(localStorage,list);
 return list.find(x=>x.id===id);
}
async function deleteQuoteDraftById(id){
 if(state?.dataBackend==='postgres'){
  await api('/api/quote-drafts/'+encodeURIComponent(id),{method:'DELETE'});
  state.quoteDrafts=removeQuoteDraft(quoteDraftsList(),id);
 }else writeLocalQuotes(localStorage,removeQuoteDraft(quoteDraftsList(),id));
}
function quoteValuesFromForm(form,total=null){
 const fd=new FormData(form),val=name=>String(fd.get(name)||''),num=name=>Number(fd.get(name)||0);
 const product=state.products.find(p=>p.code===val('code'));
 const photo=optionalSupplyFor(product,state.products);
 const amount=val('quotePhotoMode')==='yes'&&photo?num('quotePhotoQty'):0;
 return {id:activeQuoteDraftId||'',customer:val('quoteClient'),phone:val('quotePhone'),
  code:val('code'),productName:product?.name||'',quantity:num('quantity'),price:num('price'),
  colors:[val('color1'),val('color2'),val('color3')],photoUnits:amount,
  photoUnitPrice:photo?.pricePerSelection||0,
  boleta:val('boleta'),packCode:val('packCode'),packQty:num('packQty'),
  targetMarginPct:num('targetMarginPct'),hoursPerDay:num('hoursPerDay'),notes:val('quoteNotes'),
  quoteDate:val('quoteDate'),delivery:val('quoteDelivery'),thanksText:val('quoteThanks'),paymentText:val('quotePayment'),
  total:total??(Number(form.dataset.quotedTotal)||null),
  status:quoteDraftsList().find(x=>x.id===activeQuoteDraftId)?.status||'Borrador'};
}
async function saveOpenQuotation(form,{status=null,close=false}={}){
 try{
  if(!form.reportValidity())return null;
  const old=quoteDraftsList().find(x=>x.id===activeQuoteDraftId);
  const draft=await saveQuoteDraftFromValues({...quoteValuesFromForm(form),status:old?.status||'Borrador'});
  activeQuoteDraftId=draft.id;
  if(status&&status!==draft.status)await quoteDraftStatus(draft.id,status);
  toast(status==='Enviada'?'Cotización guardada como enviada':'Cotización guardada como borrador');
  if(close){closeModal();location.hash='cotizaciones';}
  return draft;
 }catch(error){toast(error.message,true);return null}
}
// Cotización de varios productos desde el formulario de pedido: no crea venta ni reserva materiales.
function multiQuoteValues(form){
 const payload=serializeMultiOrderForm(form,state);
 if(!payload.client)throw new Error('Escribe el nombre del cliente para cotizar.');
 const items=payload.items.map(it=>{
  const p=state.products.find(x=>x.code===it.code),option=p?optionalSupplyFor(p,state.products):null;
  return {code:it.code,name:(p?.name||it.code)+(p?.variantLabel&&p.variantLabel!=='Principal'?' · '+p.variantLabel:''),quantity:it.quantity,price:it.price,colors:it.colors,
   addOnUnits:it.addOnUnits||0,personalization:it.personalization||[],extra:option&&it.addOnUnits?Math.round(option.pricePerSelection*it.addOnUnits):0};
 });
 const total=items.reduce((a,x)=>a+Math.round(x.price*x.quantity+x.extra),0)+Math.round(payload.rushFee||0);
 return {payload,items,total};
}
async function saveMultiQuote(form,{image=false}={}){
 try{
  const {payload,items,total}=multiQuoteValues(form);
  const old=quoteDraftsList().find(x=>x.id===activeQuoteDraftId);
  const draft=await saveQuoteDraftFromValues({id:activeQuoteDraftId||'',customer:payload.client,phone:payload.phone,items,
   productName:items.length>1?items[0].name+' y '+(items.length-1)+' más':items[0].name,rushFee:payload.rushFee,total,boleta:payload.boleta,
   delivery:payload.delivery,quoteDate:payload.date||today(),notes:payload.detail,status:old?.status||'Borrador'});
  activeQuoteDraftId=draft.id;
  if(image)await downloadQuotePng(multiQuotationData({customer:payload.client,phone:payload.phone,items:items.map(x=>({...x,unitPrice:x.price})),rushFee:payload.rushFee,notes:payload.detail,date:payload.date||today(),delivery:payload.delivery}));
  toast(image?'Cotización guardada e imagen descargada.':'Cotización guardada. La encuentras en Ventas → Cotizaciones.');
 }catch(error){toast(error.message,true)}
}
async function downloadStoredMultiQuote(id){
 const q=quoteDraftsList().find(x=>x.id===id);if(!q?.items?.length)return;
 try{await downloadQuotePng(multiQuotationData({customer:q.customer,phone:q.phone,items:q.items.map(x=>({...x,unitPrice:x.price})),rushFee:q.rushFee,notes:q.notes,date:q.quoteDate||today(),delivery:q.delivery,thanksText:q.thanksText,paymentText:q.paymentText}))}
 catch(error){toast(error.message,true)}
}
async function finishAcceptedQuote(row){
 if(!pendingAcceptedQuoteId)return;
 const id=pendingAcceptedQuoteId;
 pendingAcceptedQuoteId='';
 if(!Number.isSafeInteger(Number(row))||Number(row)<=0){
  toast('Pedido creado. No se pudo vincular automáticamente la cotización; verifica su estado.',true);
  return;
 }
 try{
  await quoteDraftStatus(id,'Aceptada',Number(row));
  toast('Cotización aceptada y vinculada al pedido #'+(Number(row)-5));
 }catch(error){toast('El pedido se guardó, pero no se pudo actualizar la cotización: '+error.message,true)}
}
function multiPresetFromDraft(draft){
 const missing=draft.items.find(it=>!state.products.some(p=>p.code===it.code&&p.active!==false));
 if(missing)return null;
 return {items:draft.items.map(it=>({code:it.code,quantity:it.quantity,unitPrice:it.price,colors:it.colors,addOnUnits:it.addOnUnits,personalization:it.personalization})),
  client:draft.customer,phone:draft.phone,boleta:draft.boleta,date:today(),status:'Por hacer',delivery:draft.delivery||'',detail:draft.notes,rushFee:draft.rushFee||0};
}
function startOrderFromQuote(draft){
 if(!draft||draft.status==='Aceptada')return;
 if(draft.items?.length){
  const preset=multiPresetFromDraft(draft);
  if(!preset){toast('Algún producto de esta cotización ya no existe en el Catálogo.',true);return}
  pendingAcceptedQuoteId=draft.id;quotePreset=preset;openModal('order-multi');return;
 }
 const base=state.products.find(p=>p.code===draft.code);
 if(!base){toast('El producto de esta cotización ya no existe en el Catálogo.',true);return}
 pendingAcceptedQuoteId=draft.id;
 quotePreset={items:[{code:draft.code,quantity:draft.quantity,unitPrice:draft.price,
   colors:draft.colors,addOnUnits:draft.photoUnits}],client:draft.customer,phone:draft.phone,
   boleta:draft.boleta,date:today(),status:'Por hacer',delivery:draft.delivery||'',detail:draft.notes};
 openModal(state.dataBackend==='postgres'?'order-multi':'order');
}
// Cliente conocido: sugiere nombres, completa el teléfono y ofrece repetir su último pedido.
function bindKnownClients(form){
 const input=form?.elements?.client;if(!input||input.readOnly)return;
 const known=new Map();
 for(const o of [...state.sales].sort((a,b)=>a.row-b.row)){const k=normalized(o.client);if(k&&o.status!=='Cancelado')known.set(k,{name:o.client,phone:o.phone||known.get(k)?.phone||'',lastRow:o.row})}
 if(!known.size)return;
 const list=document.createElement('datalist');list.id='knownClients';
 list.append(...[...known.values()].map(c=>{const o=document.createElement('option');o.value=c.name;return o}));
 form.append(list);input.setAttribute('list','knownClients');input.setAttribute('autocomplete','off');
 const bar=document.createElement('div');bar.className='known-client-bar full';bar.hidden=true;
 const field=input.closest('.field')||input.parentElement;field.after(bar);
 const sync=()=>{
  const c=known.get(normalized(input.value));
  if(!c){bar.hidden=true;bar.dataset.shown='';return}
  if(form.elements.phone&&!form.elements.phone.value&&c.phone)form.elements.phone.value=c.phone;
  if(bar.dataset.shown===String(c.lastRow)&&!bar.hidden)return;   // no redibujar el botón al perder el foco: se perdería el clic
  bar.dataset.shown=String(c.lastRow);bar.hidden=false;bar.innerHTML='';
  const text=document.createElement('span');text.textContent='Cliente conocido.';
  const btn=document.createElement('button');btn.type='button';btn.className='button small light';btn.textContent='Repetir su último pedido';
  btn.addEventListener('click',()=>{closeModal();repeatOrder(c.lastRow)});
  bar.append(text,btn);
 };
 input.addEventListener('input',sync);input.addEventListener('change',sync);
}
function toastUndo(message,onUndo){
 const t=document.createElement('div');t.className='toast';t.innerHTML=`${icon('check')}<span>${esc(message)}</span><button type="button" class="toast-undo">Deshacer</button>`;
 $('#toastRegion').append(t);const timer=setTimeout(()=>t.remove(),7000);
 t.querySelector('.toast-undo').addEventListener('click',async()=>{clearTimeout(timer);t.remove();await onUndo()});
}
function toast(message,isError=false){const t=document.createElement('div');t.className='toast'+(isError?' error':'');t.innerHTML=`${icon(isError?'alert':'check')}<span>${esc(message)}</span>`;$('#toastRegion').append(t);setTimeout(()=>t.remove(),3800)}
async function api(path,{method='GET',data}={}){const r=await fetch(path,{method,credentials:'same-origin',cache:method==='GET'?'no-store':'default',headers:{...(data?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':csrf}:{})},body:data?JSON.stringify(data):undefined});let result;try{result=await r.json()}catch{throw new Error('No se pudo leer la respuesta del servidor.')}if(!r.ok)throw new Error(result.error||'Error de conexión.');return result}
async function init(){currentPage=(location.hash.slice(1)||'inicio').replace(/^\//,'');buildNav();globalSearchSetup();window.addEventListener('hashchange',()=>{currentPage=(location.hash.slice(1)||'inicio').replace(/^\//,'');filter=currentPage==='pedidos'?'Por hacer':'Todos';search=pendingSearch||'';pendingSearch='';render()});$('#refreshBtn').addEventListener('click',()=>load(true));$('#loginForm').addEventListener('submit',login);document.querySelector('#quickFab')?.addEventListener('click',showQuick);try{const session=await api('/api/session');csrf=session.csrf;mode=session.mode;$('#loginRoot').hidden=true;await load()}catch(e){if(e.message.includes('Inicia sesión')){$('#loginRoot').hidden=false;$('#main').innerHTML='';}else{$('#main').innerHTML=`<div class="card panel-pad"><h2>No se pudo abrir ImpresionArt3D</h2><p class="subtle-note">${esc(e.message)}</p><button class="button primary" data-action="retry">Reintentar</button></div>`}}}
async function login(e){e.preventDefault();const fd=new FormData(e.target);$('#loginError').textContent='';try{const r=await api('/api/login',{method:'POST',data:{username:fd.get('username'),password:fd.get('password')}});csrf=r.csrf;mode='real';$('#loginRoot').hidden=true;await load();e.target.reset()}catch(err){$('#loginError').textContent=err.message}}
async function load(force=false){const status=$('#syncStatus');status.classList.add('is-loading');status.innerHTML='<span class="sync-dot"></span> Actualizando';try{const s=await api(force?'/api/state?fresh=1':'/api/state');state=s;mode=s.mode;$('#demoBanner').hidden=(mode!=='demo');$('#sideMode').textContent=mode==='demo'?'Vista de demostración':'Conectado a Google Sheets';status.innerHTML='<span class="sync-dot"></span> Sincronizado';render()}catch(e){toast(e.message,true);if(!state)$('#main').innerHTML=`<div class="card panel-pad"><h2>No hay datos disponibles</h2><p class="subtle-note">${esc(e.message)}</p><button class="button" data-action="retry">Reintentar</button></div>`}finally{status.classList.remove('is-loading')}}
async function mutation(path,method,data){
 if(busy)return null;
 busy=true;
 // El mismo formulario puede usarse para guardar productos, categorías, materiales y pedidos.
 // Bloquear solo sus botones de guardado evita solicitudes duplicadas.
 const form=$('#recordForm');
 const buttons=[...(form?.querySelectorAll('button[type="submit"],#catalogSaveCategory')||[])];
 const previous=buttons.map(button=>({button,disabled:button.disabled,html:button.innerHTML}));
 for(const button of buttons){button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='Guardando…'}
 try{
  return await saveAndRefresh({
   save:()=>api(path,{method,data}),
   // La API ya confirmó el guardado: no esperar otra petición para cerrar.
   close:()=>{if(form?.isConnected)closeModal()},
   refresh:()=>load(),
   onSuccess:result=>{
    toast('¡Guardado correctamente!');
    for(const warning of (result.record?.warnings||[]))toast(warning,true);
   },
   onRefreshError:()=>toast('El cambio se guardó, pero no se pudo actualizar la vista. Usa Actualizar.',true)
  });
 }catch(error){
  toast(error.message,true);
  const panelError=$('#modalError');
  if(panelError)panelError.textContent=error.message;
  return null;
 }finally{
  busy=false;
  for(const {button,disabled,html} of previous)if(button.isConnected){
   button.disabled=disabled;
   button.innerHTML=html;
   button.removeAttribute('aria-busy');
  }
 }
}

async function archiveCatalogProduct(row){
 if(state?.dataBackend!=='postgres')return toast('Elimina productos únicamente después de activar PostgreSQL.',true);
 const p=state.products.find(x=>x.row===row&&!x.isVariant);
 if(!p)return toast('Producto no encontrado.',true);
 const variants=state.products.filter(v=>v.isVariant&&v.baseCode===p.code).length;
 if(!confirm(`¿Eliminar "${p.name}" del Catálogo${variants?' y sus '+variants+' variantes':''}?\n\nNo se podrán utilizar para nuevos pedidos. Los pedidos y costos anteriores se conservarán. Podrás restaurarlo desde "Eliminados".`))return;
 const result=await mutation('/api/catalog/products/'+row+'/archive','POST',{});
 if(result){favoriteCodes.delete(p.code);try{localStorage.setItem(favoriteStorageKey,JSON.stringify([...favoriteCodes]))}catch{}}
}
async function restoreCatalogProduct(row){
 if(state?.dataBackend!=='postgres')return toast('La restauración requiere PostgreSQL.',true);
 const p=state.products.find(x=>x.row===row&&!x.isVariant);
 if(!p)return toast('Producto no encontrado.',true);
 if(!confirm(`¿Restaurar "${p.name}" para volver a venderlo?`))return;
 await mutation('/api/catalog/products/'+row+'/restore','POST',{});
}
function toggleFavorite(code){
 if(favoriteCodes.has(code))favoriteCodes.delete(code);else favoriteCodes.add(code);
 try{localStorage.setItem(favoriteStorageKey,JSON.stringify([...favoriteCodes]))}catch{}
 render();
}
async function shareProduct(code){
 const p=state.products.find(x=>x.code===code);if(!p)return;
 const publicVisible=state.dataBackend==='postgres'&&(state.commercial?.publicCodes||[]).includes(p.code);
 const url=location.origin+'/catalogo-publico.html'+(publicVisible?'?producto='+encodeURIComponent(p.code):'');
 const msg=publicVisible?
  'Mira este producto de ImpresionArt3D: '+p.name+'\n'+url:
  'ImpresionArt3D · '+p.name+'\nPrecio referencial: '+clp(p.price)+'\nConsulta colores y personalizaciones.';
 try{
  if(navigator.share)await navigator.share({title:p.name,text:msg});
  else {await navigator.clipboard.writeText(msg);toast('Ficha de producto copiada. Puedes pegarla en WhatsApp.')}
 }catch(e){if(e.name!=='AbortError')toast('No se pudo compartir el producto.',true)}
}
async function togglePublicProduct(code,isPublished){
 if(state.dataBackend!=='postgres')return toast('Publicación disponible solo con PostgreSQL.',true);
 const item=state.products.find(p=>p.code===code&&!p.isVariant);
 if(!item)return toast('No se encontró el producto.',true);
 if(!isPublished&&!confirm('¿Publicar «'+item.name+'» con su nombre, fotografía y precio de venta en el catálogo accesible mediante enlace? Los costos y clientes seguirán privados.'))return;
 if(isPublished&&!confirm('¿Ocultar este producto del catálogo público?'))return;
 try{
  const r=await mutation('/api/commercial/publish/'+encodeURIComponent(code),'PATCH',{published:!isPublished});
  if(r)toast(isPublished?'Producto retirado del catálogo público.':'Producto publicado para clientes.');
 }catch(error){toast(error.message,true)}
}
function repeatOrder(row){
 const o=state.sales.find(x=>x.row===row);
 if(!o)return toast('No encontramos ese pedido.',true);
 const originalItems=Array.isArray(o.items)&&o.items.length?o.items:
  [{code:o.code,quantity:o.quantity,unitPrice:o.price,colors:o.colors||[]}];
 if(originalItems.some(item=>!state.products.find(x=>x.code===item.code&&x.active!==false)))
  return toast('Hay productos de este pedido que ya no están activos. Debes seleccionarlos de nuevo.',true);
 quotePreset={code:o.code,quantity:o.quantity,unitPrice:o.price,colors:(o.colors||[]).map(x=>x.color),
  items:originalItems,boleta:o.boleta,client:o.client,phone:o.phone||'',
  detail:o.detail||'',delivery:o.delivery||'',packaging:o.packaging||[]};
 openModal(state?.dataBackend==='postgres'?'order-multi':'order');
}
function clientOrders(name){
 pendingSearch=name||'';
 if(currentPage==='pedidos'){search=pendingSearch;pendingSearch='';render();return;}
 location.hash='pedidos';
}
function globalSearchSetup(){
 const outer=document.createElement('div');
 outer.className='universal-search';
 outer.innerHTML='<input id="globalSearchInput" type="search" autocomplete="off" aria-label="Buscar en toda la aplicación" placeholder="Buscar…  Ctrl+K"><div class="universal-panel" id="globalSearchResults" hidden></div>';
 document.querySelector('.top-actions')?.prepend(outer);
 const field=outer.querySelector('input'),panel=outer.querySelector('#globalSearchResults');
 const show=()=>{panel.hidden=false;panel.innerHTML=searchResults(state?comprehensiveSearchItems(state):[],field.value,{esc,icon})};
 field.addEventListener('input',show);
 field.addEventListener('focus',show);
 panel.addEventListener('keydown',event=>{
  const targets=[...panel.querySelectorAll('button[data-search-go]')];
  const pos=targets.indexOf(document.activeElement);
  if(event.key==='ArrowDown'&&targets.length){event.preventDefault();targets[(pos+1)%targets.length].focus()}
  else if(event.key==='ArrowUp'&&targets.length){event.preventDefault();targets[(pos-1+targets.length)%targets.length].focus()}
  else if(event.key==='Escape'){panel.hidden=true;field.focus()}
 });
 panel.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-search-go]');if(!btn)return;
  const route=btn.dataset.searchGo,term=btn.dataset.searchTerm;
  panel.hidden=true;field.value='';pendingSearch=term;
  if(location.hash==='#'+route){search=term;pendingSearch='';render();}else location.hash=route;
 });
 document.addEventListener('pointerdown',e=>{if(!outer.contains(e.target))panel.hidden=true});
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();field.focus();field.select();show()}
  if(e.key==='ArrowDown'&&document.activeElement===field&&panel.hidden===false){e.preventDefault();panel.querySelector('button[data-search-go]')?.focus()}
  if(e.key==='Escape'){panel.hidden=true;if(outer.contains(document.activeElement))field.focus()}
 });
}

function buildNav(){
 const renderNav=(items,mobile)=>items.map(([route,label,symbol])=>`<a class="${mobile?'mobile-link':'nav-link'}" href="#${route}" data-module-nav="${route}">${icon(symbol)}<span>${label}</span></a>`).join('');
 const {primary}=moduleNavigationGroups();
 $('#sideNav').innerHTML=renderNav(mainModuleNavigation(),false);
 const {more}=moduleNavigationGroups();
 $('#mobileNav').innerHTML=renderNav(primary,true)+(more.length?`<button type="button" id="mobileMoreBtn" class="mobile-link" aria-label="Mostrar todas las secciones" aria-haspopup="dialog" aria-expanded="false">${icon('list')}<span>Más</span></button>`:'');
 $('#mobileMoreBtn')?.addEventListener('click',showMoreNavigation);
}
function showMoreNavigation(){
 hideQuick();
 const root=$('#quickRoot');
 if(!root)return;
 const {more}=moduleNavigationGroups();
 root.innerHTML=`<div class="quick-backdrop" id="mobileMoreBackdrop"><div class="quick-sheet" role="dialog" aria-modal="true" aria-label="Todas las secciones"><div class="quick-handle"></div><h2>Más secciones</h2><div class="quick-items">${more.map(([route,label,symbol])=>`<button type="button" data-mobile-route="${route}" ${route===currentPage?'aria-current="page"':''}>${icon(symbol)}<span>${label}</span>${icon('chevron')}</button>`).join('')}</div><button class="button quick-cancel" id="mobileMoreClose">Cerrar</button></div></div>`;
 root.querySelector('#mobileMoreBackdrop').addEventListener('click',e=>{if(e.target.id==='mobileMoreBackdrop')hideQuick()});
 root.querySelector('#mobileMoreClose').addEventListener('click',hideQuick);
 root.querySelectorAll('[data-mobile-route]').forEach(el=>el.addEventListener('click',()=>{
  const route=el.dataset.mobileRoute;
  hideQuick();location.hash=route;
  if(currentPage===route)render();
 }));
 document.body.classList.add('quick-open');
 $('#mobileMoreBtn').setAttribute('aria-expanded','true');
 root.querySelector('[data-mobile-route]')?.focus();
}
function render(){if(!state)return;if(!NAV.some(v=>v[0]===currentPage))currentPage='inicio';const group=moduleForRoute(currentPage),moreButton=$('#mobileMoreBtn');if(moreButton){const selected=moduleNavigationGroups().more.some(([route])=>route===group.route);moreButton.classList.toggle('active',selected);if(selected)moreButton.setAttribute('aria-current','page');else moreButton.removeAttribute('aria-current');}$('#currentSection').textContent=group.label+' / '+(NAV.find(x=>x[0]===currentPage)?.[1]||'Inicio');document.querySelectorAll('[data-module-nav]').forEach(n=>{const active=n.dataset.moduleNav===group.route;n.classList.toggle('active',active);if(active)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')});const views={inicio:dashboard,pedidos:orders,produccion:()=>productionPage(state,{...viewHelpers(),productionFilter,
 productionTracking:productionTrackingMarkup(state,viewHelpers(),{open:productionTrackingExpanded,historyOpen:productionHistoryExpanded}),
 fleetPanel:fleetOverviewMarkup(state,viewHelpers())},search,getCrealityPanelUrl()),catalogo:catalog,cotizaciones:()=>quoteDraftsMarkup(quoteDraftsList(),{esc,clp,icon,backend:state.dataBackend}),inventario:()=>inventoryOverview(state,viewHelpers())+replenishmentMarkup(state,viewHelpers(),replenishmentParams),filamentos:inventory,empaques:packagingPage,clientes:()=>customersPage(state,{...viewHelpers(),customerSegment,crmPanel:customerGrowthMarkup({...state,quoteDrafts:quoteDraftsList()},viewHelpers())},search),compras:purchases,finanzas:finances,calculadora:()=>costCalculatorPage(state,costCalculatorDraft,{esc,clp}),caja:()=>cashflowMarkup(state,viewHelpers(),cashScenario),estadisticas:()=>salesAnalyticsMarkup(state,analyticsFilters,{esc,clp})+cfoAnalyticsMarkup({...state,quoteDrafts:quoteDraftsList()},analyticsFilters,cfoScenario,cfoOperations(),{esc,clp}),ahorro:savingsPage,configuracion:configuration,modelos3d:()=>customRequestsPanel(customData,state,viewHelpers())||'<div class="card panel-pad"><h2>Pedidos personalizados</h2><p class="subtle-note">Requiere PostgreSQL/Supabase.</p></div>'};$('#main').innerHTML=moduleTabsMarkup(currentPage)+stockSectionsMarkup(currentPage)+views[currentPage]();bindPage();if(currentPage==='modelos3d'&&!studioLoaded&&!studioLoading)refreshStudio()}
function moduleTabsMarkup(route){
 const module=moduleForRoute(route),tabs=moduleTabs(route);
 if(tabs.length<2)return '';
 return `<nav class="module-subnav" aria-label="Submódulos de ${esc(module.label)}">
  <div class="module-subnav-tabs">${tabs.map(([key,name])=>`<a href="#${key}" class="${key===tabForRoute(route)?'active':''}" ${key===tabForRoute(route)?'aria-current="page"':''}>${esc(name)}</a>`).join('')}</div>
  </nav>`;
}
function stockSectionsMarkup(route){
 if(tabForRoute(route)!=='inventario')return '';
 return `<nav class="stock-sections" aria-label="Secciones de Stock">${STOCK_SECTIONS.map(([key,name])=>`<a href="#${key}" class="${key===route?'active':''}" ${key===route?'aria-current="page"':''}>${esc(name)}</a>`).join('')}</nav>`;
}
function pageHead(title,sub,action=''){return `<div class="page-head"><div><h1>${esc(title)}</h1><p class="page-subtitle">${esc(sub)}</p></div>${action?`<div class="head-actions">${action}</div>`:''}</div>`}
function btn(label,action='new-order',symbol='plus',secondary=false){return `<button class="button ${secondary?'':'primary'}" data-action="${action}">${icon(symbol)}${esc(label)}</button>`}
function metric(label,value,note,symbol,accent){return `<div class="card metric"><div class="metric-top"><span class="metric-label">${esc(label)}</span><span class="metric-icon ${accent||''}">${icon(symbol)}</span></div><div class="metric-value">${value}</div><div class="metric-note">${note}</div></div>`}
function pill(label){let kind=({'Entregado':'green','Pagado':'green','OK':'green','Impreso':'blue','Por entregar':'blue','Imprimiendo':'purple','Por hacer':'amber','Pendiente':'amber','Abono':'amber','Cancelado':'red','COMPRAR':'red','STOCK BAJO':'amber'}[String(label)]||'gray');if(String(label||'').startsWith('COMPRAR'))kind='red';return `<span class="pill ${kind}">${esc(label||'—')}</span>`}
function colorsSmall(colors){return `<div class="mini-colors">${(colors||[]).map(c=>dot(c.color)).join('')}${colors?.length?`<small>${amount(colors.reduce((a,c)=>a+(+c.grams||0),0))} g</small>`:''}</div>`}
function stockProgress(item){const max=Math.max(1000,item.physical+item.printed+item.waste);return Math.max(0,Math.min(100,(item.available/max)*100))}
function recentOrders(limit=4){const rows=[...state.sales].sort((a,b)=>b.row-a.row).slice(0,limit);return rows.length?rows.map(o=>`<div class="order-item"><span class="order-symbol">${icon('package')}</span><div class="order-info"><strong>${esc(o.product)}</strong><small>${esc(o.client||'Cliente')} · ${shortDate(o.date)} · ${o.quantity} unid.</small></div><div class="order-end"><strong>${clp(o.gross)}</strong>${pill(o.status)}</div></div>`).join(''):`<div class="empty">${icon('shopping')}Todavía no hay pedidos.</div>`}
function dashboard(){return `${pageHead('¡Bienvenido a tu taller!','Lo que necesitas hacer hoy: imprimir, comprar y atender atrasos.',btn('Nuevo pedido'))}<div class="quick-row dashboard-quick"><button class="button" data-action="quote">${icon('calculator')} Cotizar impresión</button><a class="button light" href="#finanzas">${icon('trending-up')} Ver finanzas</a></div>${homeMarkup(state,{esc,icon,amount,dot})}`}
function orderSelect(o,field,choices){return `<select class="dropdown-inline" data-patch="orders" data-row="${o.row}" data-field="${field}" aria-label="Cambiar ${field} de ${esc(o.product)}">${choices.map(x=>`<option value="${esc(x)}" ${o[field]===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`}
const waUrl=phone=>{let n=String(phone||'').replace(/\D/g,'');if(n.length===9&&n.startsWith('9'))n='56'+n;return n.length>=10&&n.length<=15?'https://wa.me/'+n:''};
function orders(){
 const tabNames=['Todos','Por hacer','Imprimiendo','Impreso','Por entregar','Por pagar','Historial'];const unpaid=pendingPayments(state.sales);const closed=['Entregado','Cancelado'];
 const query=search.toLowerCase();const list=state.sales.filter(o=>(filter==='Historial'?closed.includes(o.status):filter==='Por pagar'?unpaid.rows.includes(o.row):filter==='Todos'?(query||!closed.includes(o.status)):o.status===filter)&&[o.product,o.code,o.client,o.detail,...(o.items||[]).map(x=>x.product+' '+x.code)].join(' ').toLowerCase().includes(query)).sort((a,b)=>b.row-a.row);
 return `${pageHead('Mis pedidos','Todos los pedidos, avances y cobros en un solo lugar.',btn('Nuevo pedido'))}
 ${unpaid.count?`<div class="unpaid-strip"><span>${icon('wallet')} Faltan por pagar <strong>${clp(unpaid.amount)}</strong> en ${unpaid.count} pedido${unpaid.count===1?'':'s'}</span><button class="button small light" data-filter="Por pagar">Ver cuáles</button></div>`:''}
 ${state.dataBackend==='postgres'?orderGroupingToolbar({active:groupingOrders,count:selectedOrderRows.size,icon}):''}
 <div class="toolbar"><div class="search">${icon('search')}<input id="searchInput" placeholder="Buscar cliente o producto" value="${esc(search)}" aria-label="Buscar pedidos"></div><div class="tabs">${tabNames.map(t=>`<button class="${t===filter?'active':''}" data-filter="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
 ${viewModeControls('pedidos')}${viewMode('pedidos')==='table'?orderListTable(list,viewHelpers(),{canEdit:state.dataBackend==='postgres',canPay:state.features?.extraStorage}):`<div class="order-card-grid">${list.length?list.map(o=>{
   const group=(state.orderGroups||[]).find(g=>g.rows.includes(Number(o.row)));
   if(group){
    const visible=list.filter(x=>group.rows.includes(Number(x.row)));
    if(Number(o.row)!==Math.max(...visible.map(x=>Number(x.row))))return '';
    const members=group.rows.map(row=>state.sales.find(x=>Number(x.row)===Number(row))).filter(Boolean).sort((a,b)=>b.row-a.row);
    return groupedOrderCard(group,members,{esc,clp,amount,pill,orderSelect,icon,dot,extraStorage:state.features?.extraStorage});
   }
   const wa=waUrl(o.phone),extra=state.features?.extraStorage;
   return `<article class="card order-card">${groupingOrders&&o.status!=='Cancelado'?`<label class="order-select-label"><input type="checkbox" data-select-order="${o.row}" ${selectedOrderRows.has(Number(o.row))?'checked':''}><span>Seleccionar pedido #${o.row-5}</span></label>`:''}<div class="order-card-head"><div><span class="eyebrow">Pedido #${o.row-5} · ${esc(dateDisplay(o.date))}</span><h3>${esc(o.product||o.code)}</h3><div class="muted">${esc(o.client)} · ${o.quantity} unidad${o.quantity===1?'':'es'}${o.variantLabel?' · '+esc(o.variantLabel):''}</div></div>${pill(o.status)}</div>
   ${o.items?.length?`<div class="multi-order-summary order-items-detail"><strong>Detalle de productos y colores</strong>${summarizeOrderItemColors(o.items).map(item=>`<div class="order-item-detail-row"><div><strong>${esc(item.product)} · ${amount(item.quantity)} un.</strong><small>${item.colors?.length?item.colors.map(c=>amount(c.quantity)+' × '+esc(c.color)).join(' · '):esc(item.recipe||'Colores según receta')}</small><small>${amount(item.grams)} g estimados · ${clp(item.unitPrice)} c/u</small>${item.optionalSupply?.units?`<small>${amount(item.optionalSupply.units)} con ${esc(item.optionalSupply.label)} · adicional ${clp(item.optionalSupply.saleAmount)}</small>`:''}${item.personalization?.length?`<small class="order-custom-summary">${item.personalization.map(v=>esc(v.label)+': '+esc(v.value)).join(' · ')}</small>`:''}</div><strong>${clp(item.subtotal)}</strong></div>`).join('')}${o.rushFee>0?`<div class="multi-order-summary-line"><span>Recargo de urgencia ${o.urgencyNote?'· '+esc(o.urgencyNote):''}</span><strong>${clp(o.rushFee)}</strong></div>`:''}</div>`:''}
    <div class="order-personalization"><div class="order-note-title">${icon('edit')} <strong>Personalización / observaciones</strong></div>
      ${o.detail?.trim()?`<p>${esc(o.detail)}</p>`:'<p class="muted">Sin observaciones registradas</p>'}
      <button type="button" class="button small light" data-action="order-note" data-row="${o.row}">Editar observaciones</button></div>
    <div class="order-costs"><div><small>Venta</small><strong>${clp(o.gross)}</strong></div><div><small>Ganancia estimada</small><strong>${clp(o.profitAfterPackaging??o.profit)}</strong></div><div><small>Filamento</small><strong>${amount(o.totalGrams)} g</strong></div></div>
   <div class="order-chips">${colorsSmall(o.colors)}${o.packaging?.length?`<span class="delivery-chip">${icon('gift')} ${o.packaging.map(x=>esc(x.name)+' ×'+x.quantity).join(', ')} · ${clp(o.packagingCost)}</span>`:''}${o.stockAlert&&o.stockAlert!=='OK'?pill(o.stockAlert):''}${o.delivery?`<span class="delivery-chip">${icon('calendar')} Entrega ${esc(dateDisplay(o.delivery))}</span>`:''}</div>
   <div class="order-controls"><label>Avance del pedido${orderSelect(o,'status',['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado','Cancelado'])}</label>
   <label>Pago${extra?`<div class="payment-indicator">${pill(o.payment)} <span>${o.paidAmount===null?'Abono sin monto':clp(o.paidAmount||0)+' recibido'}</span></div>`:orderSelect(o,'payment',['Pendiente','Abono','Pagado'])}</label></div>
   <div class="order-actions">${extra&&o.balance>0?`<button class="button small primary" data-action="payment" data-row="${o.row}">${icon('coins')} Registrar pago · ${clp(o.balance)}</button>`:''}${extra&&o.balance===null?'<span class="helper-warning">Conciliar abono anterior</span>':''}
   ${wa?`<a class="button small light" target="_blank" rel="noopener noreferrer" href="${wa}">WhatsApp</a>`:''}<button class="button small light" data-action="sale-receipt" data-row="${o.row}">${icon('package')} Comprobante</button>${state.dataBackend==='postgres'?`<button class="button small light" data-action="history" data-entity="order" data-ref="${o.row}">Historial</button>`:''}${extra?`<button class="button small light" data-action="order-meta" data-row="${o.row}">${icon('edit')} Contacto</button>`:''}${state.dataBackend==='postgres'&&['Por hacer','Imprimiendo','Impreso'].includes(o.status)?`<button class="button small light" data-action="edit-order" data-row="${o.row}">${icon('edit')} Editar pedido</button>`:''}${state.dataBackend==='postgres'&&['Por entregar','Entregado'].includes(o.status)?`<button class="button small light" data-action="order-pricing" data-row="${o.row}">${icon('edit')} Editar precios</button>`:''}<button class="button small light" data-action="assign-pack" data-row="${o.row}">${icon('gift')} Editar bolsas${o.packaging?.some(p=>state.packaging?.items?.find(x=>x.code===p.code)?.kind!=='insumo')?' · '+o.packaging.filter(p=>state.packaging?.items?.find(x=>x.code===p.code)?.kind!=='insumo').reduce((sum,p)=>sum+Number(p.quantity||0),0):''}</button>
   <label class="tithe-mini"><input type="checkbox" data-tithe="${o.row}" ${o.titheDone?'checked':''} ${o.payment!=='Pagado'?'disabled':''}> Diezmo ${clp(o.tithe||0)} entregado</label></div>
   </article>`;
 }).join(''):'<div class="card empty">No hay pedidos con esos filtros. Puedes crear uno con el botón superior.</div>'}</div>`}
 ${filter==='Historial'&&state.dataBackend==='postgres'?`<section class="card panel-pad"><div class="section-head"><h2>Últimos cambios en el taller</h2></div>${historyMarkup(filterChanges(state.changeLog,{query:search}),{esc,limit:30})}</section>`:''}`;
}


const baseProducts=()=>state.products.filter(p=>!p.isVariant&&p.active!==false&&!p.archivedAt);
const choicesForBase=code=>state.products.filter(p=>p.baseCode===code&&p.active!==false);
const variantOptions=code=>choicesForBase(code).map(p=>({value:p.code,label:(p.variantLabel||'Principal')+' · '+amount(p.grams)+' g · '+clp(p.price)}));
function variantSelectForForm(form){
 const list=variantOptions(form.elements.baseCode.value),select=form.elements.code;
 if(!select)return;
 select.innerHTML=options(list,list[0]?.value||'','Elegir variante');
}


function catalog(){
 if(catalogShowArchived&&state.dataBackend==='postgres'){
  const archived=(state.products||[]).filter(p=>!p.isVariant&&p.archivedAt);
  const needle=search.toLocaleLowerCase('es-CL').trim();
  const visible=archived.filter(p=>[p.name,p.code,p.category].join(' ').toLocaleLowerCase('es-CL').includes(needle));
  return `${pageHead('Productos eliminados','Puedes restaurarlos sin borrar los pedidos que ya se realizaron.',
    '<button class="button" data-action="show-active">Volver a Productos</button>')}
   <section class="compact-catalog">
    <div class="catalog-browser-tools">
     <label class="catalog-search-label">${icon('search')}<input id="searchInput" type="search" placeholder="Buscar eliminados…" value="${esc(search)}" aria-label="Buscar productos eliminados"></label>
     <span class="catalog-total">${visible.length} de ${archived.length} eliminados</span>
    </div>
    <div class="compact-catalog-grid">${visible.map(p=>`<article class="catalog-tile">
      <button class="catalog-tile-open" type="button" data-action="catalog-detail" data-code="${esc(p.code)}" aria-label="Ver producto eliminado ${esc(p.name)}">
       <span class="catalog-tile-image">${p.imageUrl?`<img loading="lazy" src="${esc(p.imageUrl)}" alt="">`:icon('package')}</span>
       <span class="catalog-tile-text"><span class="catalog-tile-name">${esc(p.name)}</span><span class="catalog-tile-category">Eliminado · ${esc(p.code)}</span></span>
      </button></article>`).join('')}</div>
    ${visible.length?'':'<div class="card catalog-empty">No hay productos eliminados con esta búsqueda.</div>'}
   </section>`;
 }
 return compactCatalog(state,{pageHead,icon,esc,clp,amount,search,category:catalogCategory,page:catalogPage,favorites:[...favoriteCodes]})+
  adminPublicCatalogMarkup(state,viewHelpers());
}
function inventory(){const all=state.inventory||[],items=all.filter(i=>!search||normalized([i.color,i.finish,i.tonePalette].join(' ')).includes(normalized(search)));let warn=all.filter(i=>i.available<(i.minimum??200));return `${pageHead('Filamentos','Inventario real por color, compras y consumo.',btn('Registrar pérdida','new-waste'))}${warn.length?`<div class="alert-panel" style="margin-bottom:17px">${icon('alert')}<p><b>${warn.length} color${warn.length===1?'':'es'} requiere${warn.length===1?'':'n'} atención.</b> El stock libre considera los pedidos que están por imprimirse.</p></div>`:''}<div class="toolbar"><div class="search">${icon('search')}<input id="searchInput" aria-label="Buscar filamentos" placeholder="Buscar color o acabado" value="${esc(search)}"></div></div>${viewModeControls('filamentos')}${viewMode('filamentos')==='table'?filamentListTable(items,viewHelpers(),item=>groupPurchasesByMaterial(state,item.color),state.dataBackend==='postgres'):`<div class="inventory-grid">${items.map(i=>`<div class="card inventory-card"><div class="stock-title">${filamentSpool(i.color,swatch(i.color),esc,{finish:i.finish||'normal'})}<strong>${esc(i.color)}</strong><span>${pill(i.available<0?'COMPRAR':i.available<(i.minimum??200)?'STOCK BAJO':'OK')}</span></div><div class="filament-meta-line"><span class="filament-finish-tag">${esc(FILAMENT_FINISHES.find(f=>f.id===(i.finish||'normal'))?.label||'Normal')}</span><span class="filament-palette-tag">${esc(FILAMENT_COLOR_GROUPS.find(g=>g.id===(i.tonePalette||'basicos'))?.label||'Básicos')}</span></div><div class="grams">${amount(i.available)} <small>gramos libres</small></div><div class="progress ${i.available<0?'red':i.available<(i.minimum??200)?'amber':''}" style="margin-top:13px"><span style="width:${stockProgress(i)}%"></span></div><div class="subline"><span>Físico ${amount(i.physical)} g</span><span>Reservado ${amount(i.reserved)} g</span></div><div class="subline"><span>Comprado ${amount(i.purchases)} g</span><span>${clp(i.costPerGram)} /g</span></div><div class="subline"><span>Mínimo ${amount(i.minimum??200)} g</span>${state.features?.extraStorage?`<button class="text-link" data-action="threshold" data-color="${esc(i.color)}">Cambiar mínimo</button>`:''}</div>${state.dataBackend==='postgres'?`<button class="text-link filament-edit-tone" data-action="edit-filament-tone" data-color="${esc(i.color)}">${icon('edit')} Editar nombre, tono y acabado</button>`:''}</div>`).join('')}</div>`}<section class="card panel-pad section-space"><div class="section-head"><h2>Pruebas e impresiones fallidas</h2><button class="section-link" data-action="new-waste">Registrar ${icon('plus')}</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha</th><th>Color</th><th>Motivo</th><th>Gramos</th><th>Costo estimado</th></tr></thead><tbody>${(state.wasteLogs||[]).length?state.wasteLogs.slice().reverse().map(w=>`<tr><td>${shortDate(w.date)}</td><td>${dot(w.color)} <strong>${esc(w.color)}</strong></td><td>${esc(w.reason)}<div class="muted">${esc(w.notes)}</div></td><td>${amount(w.grams)} g</td><td>${clp(w.cost)}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">Aún no hay desperdicios registrados.</td></tr>'}</tbody></table></div></section>`}

function packagingPage(){
 const items=state.packaging?.items||[],purchases=state.packaging?.purchases||[];
 const visible=items.filter(x=>(x.kind||'empaque')===materialType);
 const purchaseItems=purchases.filter(x=>visible.some(item=>item.code===x.code));
 const low=visible.filter(x=>x.available<x.minimum);
 const supplied=purchaseItems.filter(x=>x.received).reduce((a,x)=>a+x.quantity,0);
 return `${pageHead('Insumos y empaques','Materiales de personalización y entrega, con stock y costos separados.',btn('Nuevo material','new-pack-item')+btn('Registrar compra','new-pack-purchase','wallet',true))}

 <div class="material-tabs" role="group" aria-label="Tipos de materiales">
  ${['insumo','empaque'].map(kind=>`<button class="material-tab ${materialType===kind?'active':''}" type="button" data-action="material-tab" data-kind="${kind}" aria-pressed="${materialType===kind}"><strong>${kind==='insumo'?'Insumos':'Empaques'}</strong><span>${items.filter(x=>(x.kind||'empaque')===kind).length} registrados</span></button>`).join('')}
 </div>
 <p class="material-tab-description">${materialType==='insumo'?'Papel fotográfico, imanes, tarjetas y otros complementos de tus productos.':'Bolsas, cajas y envoltorios utilizados en cada entrega.'}</p>
 <div class="cards-four">
  ${metric('Unidades disponibles',amount(visible.reduce((sum,x)=>sum+Math.max(0,Number(x.available)||0),0)),'Materiales descontando reservas','package','teal')}
  ${metric('Tipos de material',amount(visible.length),'En la categoría seleccionada','layers','')}
  ${metric('Stock bajo',amount(low.length),'Tipos bajo su cantidad mínima','alert','amber')}
  ${metric('Compras recibidas',amount(supplied),'Unidades registradas en esta sección','wallet','purple')}
 </div>
 <div class="settings-note section-space">Las compras de materiales se guardan aquí como <b>existencias</b>, no se restan otra vez como un gasto de producción. Al asignarlas a un pedido se calcula su costo. Si ya registraste una compra en <b>Compras → Insumos</b>, utiliza <b>Vincular a materiales</b> desde esa compra e indica la cantidad real de bolsas u hojas que contiene. <b>No vuelvas a pagar ni registrar la misma compra.</b> El stock inicial es solo para existencias que aún no registraste en Compras.</div>
 <div class="purchase-grid section-space">
  ${visible.map(x=>`<article class="card purchase-card">
   <div class="purchase-main"><div><h3>${esc(x.name)}</h3><p>${x.kind==='insumo'?'Insumo adicional · ':'Empaque · '}${esc(x.code)} · Stock mínimo ${amount(x.minimum)} un.</p></div>${pill(x.status==='STOCK BAJO'?'STOCK BAJO':x.status==='FALTANTE'?'COMPRAR':'OK')}</div>
   <div class="mini-stats"><div><label>Disponibles</label><strong>${amount(x.available)} un.</strong></div><div><label>Reservadas</label><strong>${amount(x.reserved)}</strong></div><div><label>Utilizadas</label><strong>${amount(x.used)}</strong></div></div>
   <div class="pnl-row"><span>Existencias físicas</span><strong>${amount(x.physical)} un.</strong></div>
   <div class="pnl-row"><span>Costo medio por unidad</span><strong>${clp(x.unitCost)}</strong></div>
   <div class="pnl-row"><span>Valor aprox. del stock físico</span><strong>${clp(x.physical*x.unitCost)}</strong></div>
    ${state.dataBackend==='postgres'?`<button type="button" class="button small light material-change-type" data-action="reclassify-material" data-code="${esc(x.code)}" data-kind="${x.kind==='insumo'?'empaque':'insumo'}">Mover a ${x.kind==='insumo'?'empaques':'insumos'}</button>`:''}
  </article>`).join('')}
 </div>
 ${!visible.length?`<div class="card empty">Todavía no hay ${materialType==='insumo'?'insumos':'empaques'} registrados. Agrega uno con «Nuevo material». ${materialType==='insumo'?'Si tu papel aparece como empaque, entra en Empaques y selecciona «Mover a insumos».':''}</div>`:''}
 <section class="card panel-pad section-space"><div class="section-head"><h2>Compras y recepciones</h2><button class="button small" data-action="new-pack-purchase">${icon('plus')} Comprar materiales</button></div>
  <div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha</th><th>Material</th><th>Unidades</th><th>Total pagado</th><th>Estado</th><th>Acción</th></tr></thead>
  <tbody>${purchaseItems.length?purchaseItems.slice(0,40).map(p=>`<tr><td>${esc(dateDisplay(p.date))}</td><td>${esc(p.name)}<div class="muted">${esc(p.supplier)}</div>${p.sourcePurchaseRow?`<div class="muted">Desde Compra #${p.sourcePurchaseRow} (importe original)</div>`:''}</td><td>${amount(p.quantity)}</td><td>${clp(p.total)}</td><td>${pill(p.received?'Recibido':'Por recibir')}</td><td>${!p.received?`<button class="button small" data-action="receive-packaging" data-id="${esc(p.id)}">Marcar recibido</button>`:''}</td></tr>`).join(''):'<tr><td colspan="6" class="empty">Todavía no hay compras de materiales registradas aquí.</td></tr>'}</tbody></table></div>
 </section>`;
}

function purchases(){const list=[...(state.purchases||[])].filter(p=>!search||normalized([p.description,p.color,p.supplier,p.category].join(' ')).includes(normalized(search))).sort((a,b)=>b.row-a.row);return `${pageHead('Mis compras','Controla rollos, precios y cuotas sin entrar a la planilla.',btn('Nueva compra','new-purchase'))}<div class="quick-row"><a class="button light" href="#empaques">${icon('gift')} Compras de insumos y empaques · Empaques</a></div><div class="toolbar"><div class="search">${icon('search')}<input id="searchInput" aria-label="Buscar compras" placeholder="Buscar material, categoría o proveedor" value="${esc(search)}"></div></div>${viewModeControls('compras')}${viewMode('compras')==='table'?purchaseListTable(list,viewHelpers()):`<div class="purchase-grid">${list.map(o=>`<article class="card purchase-card"><div class="purchase-main"><div><div style="display:flex;gap:8px;align-items:center;margin-bottom:7px">${dot(o.color)}${pill(o.received?'Recibido':'Por recibir')}</div><h3>${esc(o.description||o.color)}</h3><div class="muted">${esc(o.category||'Compra')}</div><p>${esc(o.supplier)} · ${shortDate(o.date)}</p></div><div class="purchase-price">${clp(o.total)}</div></div><div class="mini-stats"><div><label>${o.category==='Filamento'?'Material':'Cantidad'}</label><strong>${o.category==='Filamento'?amount(o.grams)+' g':amount(o.rolls)+' un.'}</strong></div><div><label>${o.category==='Filamento'?'Costo / g':'Costo / unidad'}</label><strong>${o.category==='Filamento'?clp(o.pricePerGram):clp(o.total/(o.rolls||1))}</strong></div><div><label>Cuotas</label><strong>${o.paidQuotas||0}/${o.quotas||0}</strong></div></div><div class="purchase-actions"><label style="font-size:11px;color:#677589;display:flex;align-items:center;gap:7px"><input type="checkbox" data-received="${o.row}" ${o.received?'checked':''}> Recibido físicamente</label>${o.quotas>0?`<button class="button small" data-action="paid-quotas" data-row="${o.row}">${icon('edit')}Cuotas pagadas</button>`:pill('Pago directo')}${state.dataBackend==='postgres'&&o.category==='Insumos'?(o.packagingLink
 ?`<a class="button small light" href="#empaques">${icon('gift')} Vinculado a materiales · ${amount(o.packagingLink.units)} un.</a>`
 :`<button class="button small" data-action="link-packaging" data-row="${o.row}">${icon('gift')} Vincular a materiales</button>`):''}</div></article>`).join('')}</div>${!list.length?'<div class="card empty">Todavía no has registrado compras.</div>':''}`}`}
function barChart(){const months=state.months||[];const max=Math.max(1,...months.map(m=>Math.max(m.sales||0,m.production||0)));return `<div class="chart-legend"><span><i class="legend-dot"></i>Ventas</span><span><i class="legend-dot second"></i>Costos</span></div><div class="bar-chart">${months.map(m=>`<div class="bar-group" title="${esc(m.key)} · ${clp(m.sales)} ventas"><span class="bar secondary" style="height:${Math.max(1,(m.production/max)*100)}%"></span><span class="bar" style="height:${Math.max(1,(m.sales/max)*100)}%"></span></div>`).join('')}</div><div class="bar-labels">${months.map(m=>`<span>${esc(monthName(m.key))}</span>`).join('')}</div>`}
function finances(){const todayId=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit'}).format(new Date()),fm=financeMonth(state.months,financeSel,todayId);if(fm.index>=0)monthIndex=fm.index;const cashMap=state.extras?.cashByMonth||{},cashOf=x=>x.accumulated?Object.entries(cashMap).filter(([k])=>k<=todayId).reduce((a,[,v])=>a+(Number(v)||0),0):(cashMap[x.monthId||monthKeyFromReport(x.key)]||0);let m=fm.month,goal=state.goal||{},net=(m.sales||0)-(m.vat||0),cash=cashOf(m),suggested=state.features?.extraStorage?Math.round(cash*goal.percent):m.suggestedSavings;return `${pageHead('Resultados','Ganancias, diezmo y ahorro para tu próxima máquina.',btn('Editar mi meta','goal-settings','edit'))}<div class="cards-four">${metric('Ventas del período',clp(m.sales),'Importe bruto','trending-up','teal')}${metric('Ganancia estimada',clp(m.profitAfterPackaging??m.profit),'Después de materiales adicionales usados','coins','purple')}${metric('Diezmo sugerido',clp(m.titheAfterPackaging??m.tithe),'10% de utilidad positiva estimada','gift','amber')}${metric('Ahorro sugerido',clp(suggested),`${percentage(goal.percent)} de ventas cobradas`,'target','teal')}</div><div class="finance-grid section-space"><section class="card chart-box"><div class="section-head"><h2>Ventas y costos · 12 meses</h2></div>${barChart()}<div class="subtle-note">${state.dataBackend==='postgres'?'Los gráficos utilizan registros de PostgreSQL; las ventas se asignan a la fecha del pedido.':'Los gráficos utilizan cifras de Google Sheets; las ventas se asignan a la fecha del pedido.'}</div></section><section class="card panel-pad"><div class="section-head"><h2>${m.accumulated?'Resultado acumulado':'Resultado mensual'}</h2><select id="monthSelect" class="dropdown-inline" aria-label="Período del resumen"><option value="actual" ${financeSel==='actual'?'selected':''}>Este mes (${esc(financeMonth(state.months,'actual',todayId).month.key)})</option><option value="acum" ${financeSel==='acum'?'selected':''}>Acumulado hasta hoy</option>${(state.months||[]).map((x,i)=>`<option value="${i}" ${financeSel!=='actual'&&financeSel!=='acum'&&i===monthIndex?'selected':''}>${esc(x.key)}</option>`).join('')}</select></div><div class="subtle-note" style="margin:-4px 0 10px">${m.accumulated?`Suma de ${m.monthsCount} ${m.monthsCount===1?'mes':'meses'}${m.from?', desde '+esc(((state.months||[]).find(x=>monthIdOf(x)===m.from)||{}).key||m.from):''} hasta hoy.`:financeSel==='actual'?`Mes en curso: ${esc(m.key)}. Se actualiza con cada venta.`:''}${m.empty?' Aún no hay movimientos este mes.':''}</div>${[['Ventas',m.sales],['IVA de ventas',-m.vat],['Costos de fabricación',-m.production],['Otros gastos',-m.expenses],['Pruebas / fallas',-m.waste],['Empaques e insumos usados',-(m.packagingCost||0)]].map(([k,v])=>`<div class="pnl-row"><span>${k}</span><strong>${clp(v)}</strong></div>`).join('')}<div class="pnl-row strong"><span>Ganancia neta estimada</span><strong>${clp(m.profitAfterPackaging??m.profit)}</strong></div><div class="pnl-row"><span>Diezmo estimado</span><strong>${clp(-(m.titheAfterPackaging??m.tithe))}</strong></div><div class="pnl-row strong"><span>Después del diezmo</span><strong>${clp(m.afterTitheAfterPackaging??m.afterTithe)}</strong></div>${state.features?.extraStorage?financeExpensesMarkup({expenses:state.extras?.expenses,recurring:state.extras?.recurringExpenses,monthId:m.monthId||monthIdOf(m),todayId,accumulated:m.accumulated,clp,esc}):''}${m.accumulated||(m.empty&&!state.features?.extraStorage)?'':`<button class="button small" style="width:100%;margin-top:14px" data-action="${state.features?.extraStorage?'expense':'edit-month'}">${icon('edit')} ${state.features?.extraStorage?'Registrar otro gasto':'Registrar gastos y ahorro guardado'}</button>`}</section></div><div class="finance-grid section-space"><section class="goal-card"><div class="mini-over">PLAN DE CRECIMIENTO · NUEVA MÁQUINA</div><h2>${esc(goal.machine||'Mi próxima máquina')}</h2><div class="money">${clp(goal.actualSaved)} <small>ahorrados</small></div><div class="progress thick"><span style="width:${Math.max(0,Math.min(100,(goal.progress||0)*100))}%"></span></div><div class="breakdown"><span>${percentage(goal.progress||0)} de la meta</span><span>Meta ${clp(goal.price)}</span></div><div style="margin-top:21px;display:grid;grid-template-columns:1fr 1fr;gap:20px"><div><small>Aún te faltan</small><h2 style="font-size:19px;margin:5px 0">${clp(goal.left)}</h2></div><div><small>Tiempo estimado</small><h2 style="font-size:19px;margin:5px 0">${typeof goal.monthsLeft==='number'?`${goal.monthsLeft} meses`:'Por definir'}</h2></div></div><button class="button small" style="margin-top:19px" data-action="goal-settings">${icon('target')} Editar meta</button></section><section class="card panel-pad"><div class="section-head"><h2>Lo mínimo para funcionar</h2></div><div class="pnl-row"><span>Cuotas y obligaciones del mes</span><strong>${clp(m.liabilities)}</strong></div><div class="pnl-row"><span>Unidades mínimas (producto modelo)</span><strong>${m.minUnits||'—'}</strong></div><div class="pnl-row"><span>Ventas brutas de equilibrio</span><strong>${m.accumulated?'—':clp(m.minSales)}</strong></div><div class="pnl-row"><span>Ahorro realmente separado</span><strong>${clp(m.saved)}</strong></div><div class="pnl-row"><span>Cobros por fecha de pago</span><strong>${clp(cash)}</strong></div><a class="section-link" href="#ahorro">Ver movimientos de ahorro ${icon('chevron')}</a><div class="subtle-note">${state.dataBackend==='postgres'?'El punto de equilibrio es referencial y no equivale a una liquidación tributaria.':'El punto de equilibrio sigue siendo una simulación basada en Google Sheets.'}</div></section></div>${profitabilityMarkup(state,viewHelpers())}`}
function savingsPage(){const g=state.goal,e=state.extras||{},active=state.features?.extraStorage;
 const entries=[...(e.savings||[])].sort((a,b)=>b.date.localeCompare(a.date));
 const suggested=active?Math.round(Object.values(e.cashByMonth||{}).reduce((a,v)=>a+v,0)*g.percent):(state.months||[]).reduce((a,m)=>a+(m.suggestedSavings||0),0);
 const retained=g.actualSaved||0;
 return `${pageHead('Mi fondo para maquinaria','Separamos el ahorro sugerido del dinero realmente guardado.',btn('Editar meta','goal-settings','edit'))}
 <div class="savings-hero"><div class="mini-over">MI PRÓXIMA MÁQUINA</div><h2>${esc(g.machine||'Una impresora nueva')}</h2><div class="savings-money">${clp(retained)} <small>ahorrado realmente</small></div><div class="progress thick"><span style="width:${Math.round(Math.max(0,Math.min(1,g.progress||0))*100)}%"></span></div><div class="goal-meta"><span>${percentage(g.progress||0)} de la meta</span><span>Meta ${clp(g.price)}</span></div><div class="savings-summary"><div><small>Faltan</small><strong>${clp(g.left)}</strong></div><div><small>Meses estimados</small><strong>${typeof g.monthsLeft==='number'?g.monthsLeft:'Por definir'}</strong></div><div><small>Porcentaje</small><strong>${percentage(g.percent)}</strong></div></div></div>
 <div class="cards-two section-space">${metric('Sugerido por apartar',clp(suggested),'Calculado sobre ventas pagadas','target','teal')}${metric('Fondo disponible',clp(retained),'Solo dinero que registraste como guardado','wallet','purple')}</div>
 ${active?`<div class="quick-row"><button class="button primary" data-action="saving-deposit">${icon('plus')} Apartar dinero</button><button class="button" data-action="saving-withdraw">${icon('wallet')} Retirar</button></div>`:`<div class="alert-panel">${icon('info')}<p>Para registrar depósitos y retiros con fecha, activa el registro auxiliar desde <a href="#configuracion">Configuración</a>. El resumen actual sigue disponible en Sheets.</p></div>`}
 <section class="card panel-pad section-space"><div class="section-head"><h2>Movimientos del fondo</h2></div>${entries.length?entries.map(x=>`<div class="movement-row"><div><strong>${esc(x.data.kind||'Movimiento')}</strong><small>${esc(dateDisplay(x.date))} · ${esc(x.data.note||'Sin nota')}</small></div><strong class="${x.amount<0?'negative':'positive'}">${x.amount<0?'−':'+'}${clp(Math.abs(x.amount))}</strong></div>`).join(''):'<p class="subtle-note">Aún no hay movimientos registrados en la aplicación.</p>'}</section>
 <p class="subtle-note">El porcentaje de ahorro se aplica a las ventas cobradas. Guardar dinero no reduce la utilidad contable ni el cálculo del diezmo.</p>`}
function configuration(){const active=state.features?.extraStorage;
 return `${pageHead('Configuración','Tus datos, conexiones y respaldos.')}
 <div class="content-split"><section class="card panel-pad"><div class="section-head"><h2>${state.dataBackend==='postgres'?'Base de datos PostgreSQL':'Conexión con Google Sheets'}</h2>${pill(mode==='demo'?'Demostración':'Conectado')}</div>
 <p class="subtle-note">${mode==='demo'?'Estás probando datos inventados. No se escribe en tu planilla.':state.dataBackend==='postgres'?'Los registros se guardan directamente en PostgreSQL, sin necesitar Google Sheets.':'La app lee Google Sheets y escribe solo en campos permitidos.'}</p>
 ${state.sheetUrl?`<a class="button" href="${esc(state.sheetUrl)}" target="_blank" rel="noopener noreferrer">${icon('layers')} Abrir planilla privada</a>`:state.dataBackend==='postgres'?'<p class="subtle-note">PostgreSQL es ahora el origen de los datos.</p>':'<p class="subtle-note">La planilla real no se muestra ni se comparte durante la demostración.</p>'}
 <div class="settings-note section-space"><b>Datos adicionales privados</b><p>${state.dataBackend==='postgres'?'Contactos, cobros, variantes, empaques y costos se guardan directamente en la base de datos.':'Los datos auxiliares se guardan en una pestaña oculta de Google Sheets.'}</p></div>
 ${active?`<div class="status-inline positive">${icon('check')} Registro auxiliar activo</div>`:`<button class="button primary" data-action="extras-setup">${icon('plus')} Activar registro auxiliar</button>`}
 </section>
 <section class="card panel-pad"><div class="section-head"><h2>Mi negocio</h2></div>
 <div class="pnl-row"><span>Moneda</span><strong>CLP</strong></div><div class="pnl-row"><span>IVA configurado</span><strong>${percentage(state.settings.iva)}</strong></div>
 <div class="pnl-row"><span>Diezmo sobre utilidades</span><strong>${percentage(state.settings.tithePercent)}</strong></div><div class="pnl-row"><span>Ahorro para maquinaria</span><strong>${percentage(state.goal.percent)}</strong></div>
 <div class="quick-row section-space"><button class="button" data-action="goal-settings">${icon('target')} Meta</button><button class="button" data-action="export">${icon('package')} Descargar respaldo JSON</button>${mode!=='demo'?`<button class="button" data-action="logout">Cerrar sesión</button>`:''}</div>
 <p class="subtle-note">La copia JSON contiene datos de clientes. Guárdala en un lugar privado. Las credenciales de la base de datos no se descargan desde la app.</p>
 </section></div>${renderStorageSettings(state,{esc,icon})}`;
}

const cfoOperations=()=>state?.dataBackend==='postgres'?(state.cfoOperations||[]):localOperations(localStorage);
async function recordCfoOperation(data){
 const old=cfoOperations().find(x=>x.id===data.id);
 if(state.dataBackend==='postgres'){
  const path=old?'/api/cfo/operations/'+encodeURIComponent(old.id):'/api/cfo/operations';
  const response=await api(path,{method:old?'PATCH':'POST',data});
  const next=updateOperations(cfoOperations(),response.record,state.products);
  state.cfoOperations=next.records;
  return response.record;
 }
 const next=updateOperations(cfoOperations(),data,state.products);
 writeOperations(localStorage,next.records);return next.entry;
}
async function refreshStudio(){studioLoading=true;try{if(state?.dataBackend==='postgres')customData=await api('/api/custom/requests');studioLoaded=true;render()}catch(error){toast(error.message,true)}finally{studioLoading=false}}
function bindPage(){
 bindCostCalculatorPage();
 if(currentPage==='modelos3d')bindCustomRequests($('#main'),{api:(url,{method='GET',data}={})=>api(url,{method,data}),toast,refresh:refreshStudio,state,data:customData});
 const tracker=document.querySelector('[data-production-tracking]');
 tracker?.addEventListener('toggle',()=>{productionTrackingExpanded=tracker.open});
 const history=document.querySelector('[data-production-history]');
 history?.addEventListener('toggle',()=>{productionHistoryExpanded=history.open});
 document.querySelectorAll('[data-task-route]').forEach(el=>el.addEventListener('click',()=>{const route=el.dataset.taskRoute;if(location.hash!=='#'+route)location.hash=route;const act=el.dataset.taskAction;if(act){if(act==='new-purchase')openModal('purchase',{color:el.dataset.taskColor||'',category:'Filamento'});else action(act,{row:Number(el.dataset.taskRow)})}}));document.querySelectorAll('[data-action]').forEach(el=>el.addEventListener('click',()=>action(el.dataset.action,el.dataset)));document.querySelectorAll('[data-production-filter]').forEach(el=>el.addEventListener('click',()=>{productionFilter=el.dataset.productionFilter;render()}));
 document.querySelectorAll('[data-production-status]').forEach(el=>el.addEventListener('change',async()=>mutation('/api/items/orders/'+Number(el.dataset.productionStatus),'PATCH',{status:el.value})));
 let movingRow=0;
 document.querySelectorAll('[data-production-card]').forEach(el=>{
  el.addEventListener('dragstart',event=>{movingRow=Number(el.dataset.productionCard);el.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(movingRow))});
  el.addEventListener('dragend',()=>{movingRow=0;document.querySelectorAll('[data-production-stage]').forEach(c=>c.classList.remove('drag-target'));el.classList.remove('is-dragging')});
 });
 document.querySelectorAll('[data-production-stage]').forEach(col=>{
  col.addEventListener('dragover',event=>{if(movingRow){event.preventDefault();event.dataTransfer.dropEffect='move';col.classList.add('drag-target')}});
  col.addEventListener('dragleave',event=>{if(!col.contains(event.relatedTarget))col.classList.remove('drag-target')});
  col.addEventListener('drop',async event=>{
   event.preventDefault();col.classList.remove('drag-target');
   const row=Number(event.dataTransfer.getData('text/plain')||movingRow),status=col.dataset.productionStage;
   movingRow=0;
   const order=state.sales.find(o=>Number(o.row)===row);
   if(order&&order.status!==status&&['Por hacer','Imprimiendo','Impreso','Por entregar'].includes(status))
    await mutation('/api/items/orders/'+row,'PATCH',{status});
  });
 });
 document.querySelectorAll('[data-filter]').forEach(el=>el.addEventListener('click',()=>{filter=el.dataset.filter;render()}));document.querySelectorAll('[data-segment]').forEach(el=>el.addEventListener('click',()=>{customerSegment=el.dataset.segment;render()}));document.querySelectorAll('[data-catalog-category]').forEach(el=>el.addEventListener('click',()=>{catalogCategory=el.dataset.catalogCategory;catalogPage=1;render()}));document.querySelectorAll('[data-catalog-page]').forEach(el=>el.addEventListener('click',()=>{catalogPage=Number(el.dataset.catalogPage)||1;render();document.querySelector('#catalogBrowse')?.scrollIntoView({behavior:'smooth',block:'start'})}));$('#searchInput')?.addEventListener('input',e=>{const pos=e.target.selectionStart;search=e.target.value;if(currentPage==='catalogo')catalogPage=1;render();const inp=$('#searchInput');inp?.focus();inp?.setSelectionRange(pos,pos)});$('#monthSelect')?.addEventListener('change',e=>{const v=e.target.value;financeSel=v==='actual'||v==='acum'?v:Number(v);if(typeof financeSel==='number')monthIndex=financeSel;render()});
 document.querySelectorAll('[data-replenishment]').forEach(el=>el.addEventListener('change',()=>{
  const key=el.dataset.replenishment,raw=Number(el.value);
  if(['leadDays','coverDays'].includes(key)&&Number.isSafeInteger(raw)&&raw>=1&&raw<=180){replenishmentParams[key]=raw;render();}
 }));
 document.querySelector('#savePublicCatalogPhone')?.addEventListener('click',async()=>{
  const input=document.querySelector('#publicCatalogPhone');
  if(!input)return;
  try{await mutation('/api/commercial/public-settings','PATCH',{publicPhone:input.value})}
  catch(error){toast(error.message,true)}
 });
 document.querySelectorAll('[data-cash-scenario]').forEach(el=>el.addEventListener('change',()=>{
  const key=el.dataset.cashScenario,value=Number(el.value);
  if(!Object.prototype.hasOwnProperty.call(cashScenario,key)||!Number.isFinite(value))return;
  if(key==='collectionRate'&&(value<0||value>100))return;
  if(key==='weeklyOutflow'&&value<0)return;
  cashScenario[key]=value;
  try{localStorage.setItem('i3d_phase2_cash_scenario_v1',JSON.stringify(cashScenario))}catch{}
  render();
 }));
 document.querySelectorAll('[data-analytics-filter]').forEach(el=>{
  const update=()=>{
   const key=el.dataset.analyticsFilter;
   if(!Object.prototype.hasOwnProperty.call(analyticsFilters,key))return;
   analyticsFilters[key]=el.value;
   render();
  };
  el.addEventListener('change',update);
 });
 document.querySelectorAll('[data-cfo-scenario]').forEach(el=>el.addEventListener('change',()=>{
  const key=el.dataset.cfoScenario;
  if(!['code','priceChangePct','volumeChangePct','failRatePct','laborPerUnit','capacityHours','monthlyUnits'].includes(key))return;
  cfoScenario[key]=key==='code'?el.value:Number(el.value);
  if(key==='code')cfoScenario={code:el.value,capacityHours:cfoScenario.capacityHours||160};
  render();
 }));
 document.querySelectorAll('[data-patch]').forEach(el=>el.addEventListener('change',async e=>{
  const data={[el.dataset.field]:e.target.value},previous=el.querySelector('option[selected]')?.value;
  const path=`/api/items/${el.dataset.patch}/${el.dataset.row}`;
  const done=await mutation(path,'PATCH',data);
  // Deshacer durante unos segundos (un pedido cancelado no se puede reabrir, por eso no se ofrece).
  if(done&&previous&&previous!==e.target.value&&e.target.value!=='Cancelado')toastUndo(`${el.dataset.field==='status'?'Avance':'Pago'} cambiado a «${e.target.value}».`,()=>mutation(path,'PATCH',{[el.dataset.field]:previous}));
 }));document.querySelectorAll('[data-tithe]').forEach(el=>el.addEventListener('change',async()=>mutation(`/api/items/orders/${el.dataset.tithe}`,'PATCH',{titheDone:el.checked})));document.querySelectorAll('[data-received]').forEach(el=>el.addEventListener('change',async()=>mutation(`/api/items/purchases/${el.dataset.received}`,'PATCH',{received:el.checked})));document.querySelectorAll('[data-select-order]').forEach(el=>el.addEventListener('change',()=>{
 const row=Number(el.dataset.selectOrder);
 if(el.checked)selectedOrderRows.add(row);else selectedOrderRows.delete(row);
 render();
}));bindStorageSettings({api,load,toast});}
async function openOrderWithFreshCatalog(preset){
 try{
  // El Catálogo puede haberse modificado en otro dispositivo. No reutilizar
  // el snapshot antiguo cuando se eligen colores para un pedido nuevo.
  const latest=await api('/api/state?fresh=1');
  if(!Array.isArray(latest.products)||!Array.isArray(latest.inventory))
   throw new Error('No se pudieron actualizar los colores del Catálogo.');
  state=latest;
  quotePreset=preset;
  openModal(latest.dataBackend==='postgres'?'order-multi':'order');
 }catch(error){
  toast('No se pudo actualizar el Catálogo: '+error.message+'. Vuelve a intentarlo.',true);
 }
}
async function groupSelectedOrders(){
 const rows=[...selectedOrderRows];
 if(rows.length<2){toast('Selecciona al menos dos pedidos.',true);return}
 const selected=rows.map(row=>state.sales.find(o=>Number(o.row)===row));
 if(selected.some(o=>!o)){toast('Hay pedidos desactualizados. Actualiza la página.',true);return}
 const normalize=s=>String(s||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-CL').replace(/\s+/g,' ');
 if(new Set(selected.map(o=>normalize(o.client))).size!==1){
  toast('Solo puedes agrupar pedidos del mismo cliente.',true);return;
 }
 if(!confirm('¿Agrupar '+rows.length+' pedidos de '+selected[0].client+'?\n\nConservarán sus pagos, costos e inventario por separado. Podrás desagruparlos.'))return;
 const done=await mutation('/api/orders/groups','POST',{rows});
 if(done){groupingOrders=false;selectedOrderRows.clear();render()}
}
async function ungroupSelectedOrders(id){
 if(!confirm('¿Desagrupar estos pedidos? Volverán a aparecer por separado, sin cambiar sus valores ni pagos.'))return;
 await mutation('/api/orders/groups/'+id,'DELETE',{});
}
function editOrderPreset(order){
 const legacy=Array.isArray(order.items)&&order.items.length?order.items:
  [{code:order.code,quantity:order.quantity,unitPrice:order.price,colors:order.colors||[]}];
 return {editing:true,code:order.code,items:legacy.map(item=>({
  code:item.code,quantity:Number(item.quantity)||1,unitPrice:Number(item.baseUnitPrice??item.unitPrice??item.price??order.price),
  colors:item.colors||[],optionalSupply:item.optionalSupply||null
 })),client:order.client,date:order.date,delivery:order.delivery||'',phone:order.phone||'',
  boleta:order.boleta||'No',status:order.status,rushFee:Number(order.rushFee)||0,
  urgencyNote:order.urgencyNote||'',detail:order.detail||'',
  originalGross:Number(order.gross)||0,alreadyPaid:Number(order.paidAmount)||0,
  originalColors:(order.colors||[]).map(c=>({color:c.color,grams:Number(c.grams)||0}))};
}
async function openEditOrder(row){
 try{
  const latest=await api('/api/state?fresh=1');
  const order=latest.sales?.find(o=>Number(o.row)===row);
  if(!order)throw new Error('Pedido no encontrado.');
  if(!['Por hacer','Imprimiendo','Impreso'].includes(order.status))
   throw new Error('Puedes editar el contenido hasta el estado Impreso inclusive. Para pedidos Por entregar o Entregados, crea un pedido adicional.');
  if(order.titheDone)throw new Error('Este pedido tiene el diezmo marcado como entregado. Revisa la conciliación.');
  if(order.paidAmount===null)throw new Error('Concilia primero los abonos históricos de este pedido.');
  state=latest;
  openModal('order-edit',{row});
 }catch(error){toast(error.message,true)}
}
async function reclassifyMaterial(code,kind){
 const item=(state.packaging?.items||[]).find(x=>x.code===code);
 if(!item||!['insumo','empaque'].includes(kind))return;
 if(!confirm('¿Mover «'+item.name+'» a '+(kind==='insumo'?'Insumos':'Empaques')+'? Se mantendrán el stock y las compras.'))return;
 await mutation('/api/packaging/items/'+encodeURIComponent(code)+'/classification','PATCH',{kind});
}
async function confirmProductionPlan(row){
 const ticket=(state.productionTracking||[]).find(x=>Number(x.orderRow)===row);
 if(!ticket)return toast('No se encontró la ficha de producción. Actualiza la página.',true);
 if((ticket.observations||[]).length)
  return toast('Ya existen registros para este pedido. Usa «Agregar registro» para evitar duplicarlos.',true);
 if(!(ticket.estimatedHours>0&&ticket.estimatedGrams>0))
  return toast('Faltan datos previstos de tiempo o filamento. Usa «Registrar diferencia».',true);
 const hours=amount(ticket.estimatedHours),grams=amount(ticket.estimatedGrams);
 const message='¿Confirmar la fabricación completa del pedido #'+(row-5)+' según la ficha de Creality Print?\n\n'+
  'Tiempo: '+hours+' h\nFilamento: '+grams+' g\nFallas: 0\n\n'+
  'Se guardará que confirmaste los valores previstos; no se medirá el costo real ni se descontará stock otra vez.';
 if(!confirm(message))return;
 const requestKey=pendingSlicerConfirmations.get(row)||crypto.randomUUID();
 pendingSlicerConfirmations.set(row,requestKey);
 const result=await mutation('/api/production/confirm-plan','POST',{orderRow:row,requestKey});
 if(result){
  pendingSlicerConfirmations.delete(row);
  toast('Pedido confirmado con los valores de la ficha.');
 }
}
function saleReceiptData(order){
 const items=Array.isArray(order.items)&&order.items.length?order.items.map(item=>({name:item.product||item.name||item.code||'Producto',quantity:Number(item.quantity)||0,unitPrice:Number(item.unitPrice??item.price)||0,subtotal:Number(item.subtotal??((Number(item.quantity)||0)*(Number(item.unitPrice??item.price)||0)))||0})):[{name:order.product||order.code||'Producto',quantity:Number(order.quantity)||0,unitPrice:Number(order.price)||0,subtotal:(Number(order.quantity)||0)*(Number(order.price)||0)}];
 const paidUnknown=order.paidAmount==null&&!['Pendiente','Pagado'].includes(order.payment);
 const paid=order.paidAmount==null?(order.payment==='Pagado'?Number(order.gross)||0:0):Number(order.paidAmount)||0;
 return {folio:String(Number(order.row)-5),date:dateDisplay(order.date),customer:order.client||'Cliente',items,subtotal:Number(order.subtotal??((Number(order.gross)||0)-(Number(order.rushFee)||0)))||0,rushFee:Number(order.rushFee)||0,total:Number(order.gross)||0,paidAmount:paid,paidUnknown};
}
async function openSaleReceipt(row){
 try{const latest=await api('/api/state?fresh=1');state=latest;const order=latest.sales?.find(x=>Number(x.row)===Number(row));if(!order)throw new Error('Pedido no encontrado.');openModal('receipt',{row:Number(row)});}
 catch(error){toast('No se pudo abrir el comprobante: '+error.message,true)}
}
function bindSaleReceipt(form,order){
 if(!form||!order)return;const data=saleReceiptData(order),download=$('#downloadSaleReceipt'),share=$('#shareSaleReceipt'),status=$('#saleReceiptStatus');let blob=null;
 const prepare=async()=>{try{status.textContent='Preparando imagen PNG…';blob=await saleReceiptPng(data);if(!form.isConnected)return;download.disabled=false;share.disabled=false;download.textContent='Descargar comprobante PNG';share.textContent='Enviar al cliente';status.textContent='Comprobante listo para compartir.';}catch(error){status.textContent=error.message;download.disabled=false;download.textContent='Reintentar imagen';}};
 download?.addEventListener('click',()=>{if(!blob){prepare();return}try{downloadSaleReceipt(data,blob);toast('Comprobante descargado.')}catch(error){toast(error.message,true)}});
 share?.addEventListener('click',()=>{if(!blob)return toast('La imagen aún se está preparando.',true);try{const result=shareSaleReceipt(data,blob);if(result){result.then(()=>toast('Comprobante compartido.')).catch(error=>{if(error?.name!=='AbortError')toast(error.message,true)});return;}downloadSaleReceipt(data,blob);const phone=String(order.phone||'').replace(/\D/g,'');const message='Hola '+data.customer+', te compartimos el comprobante de tu compra en ImpresionArt3D. Total: '+clp(data.total)+'.';window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');status.textContent='Imagen descargada. Adjunta el PNG en WhatsApp para enviarlo al cliente.';toast('Comprobante descargado. Adjunta la imagen en WhatsApp.');}catch(error){toast(error.message,true)}});
 prepare();
}
function action(id,data={}){switch(id){case 'set-view-mode':if(tableViews.has(data.route)){listModes[data.route]=data.mode==='table'?'table':'cards';try{localStorage.setItem(LIST_MODE_KEY,JSON.stringify(listModes))}catch{}render()}return;case 'configure-creality-link':return configureCrealityLink();case 'fleet-printer':return openModal('fleet-printer',{id:data.id||''});case 'toggle-group-orders':groupingOrders=!groupingOrders;selectedOrderRows.clear();return render();case 'confirm-group-orders':return groupSelectedOrders();case 'ungroup-orders':return ungroupSelectedOrders(Number(data.id));case 'order-note':return openModal('order-note',{row:Number(data.row)});case 'sale-receipt':return openSaleReceipt(Number(data.row));case 'group-size-wizard':return openModal('group-size-wizard');case 'new-order':return openOrderWithFreshCatalog(null);case 'repeat-order':return repeatOrder(Number(data.row));case 'client-orders':return clientOrders(data.query);case 'client-detail':return openModal('client-detail',{name:data.query});case 'crm-contact':return openModal('crm-contact',{name:data.query});case 'advance-order':return mutation('/api/items/orders/'+Number(data.row),'PATCH',{status:data.status});case 'toggle-favorite':return toggleFavorite(data.code);case 'quick-product-order':return openOrderWithFreshCatalog({code:data.code});case 'quick-product-quote':activeQuoteDraftId='';return openModal('quote',{code:data.code});case 'share-product':return shareProduct(data.code);case 'toggle-public-product':return togglePublicProduct(data.code,data.published==='true');case 'catalog-detail':return openModal('catalog-detail',{code:data.code});case 'show-archived':catalogShowArchived=true;search='';catalogCategory='Todas';catalogPage=1;return render();
case 'show-active':catalogShowArchived=false;search='';catalogCategory='Todas';catalogPage=1;return render();
case 'archive-product':return archiveCatalogProduct(Number(data.row));
case 'restore-product':return restoreCatalogProduct(Number(data.row));
case 'group-existing-size':return openModal('group-existing-size',{code:data.code});case 'new-product':return openModal('product');case 'goto-cost-calculator':location.hash='calculadora';return;case 'edit-product':return openModal('product-edit',{row:Number(data.row)});case 'new-variant':return openModal('variant',{baseCode:data.code});case 'edit-variant':return openModal('variant-edit',{code:data.code});case 'edit-filament-tone':return openModal('filament-color',{color:data.color});case 'history':return openModal('change-history',{entity:data.entity,ref:data.ref,title:data.title||''});case 'new-purchase':return openModal('purchase',{color:data.color||'',category:data.category||'Filamento'});case 'link-packaging':return openModal('purchase-packaging-link',{row:Number(data.row)});case 'material-tab':materialType=data.kind==='empaque'?'empaque':'insumo';return render();case 'reclassify-material':return reclassifyMaterial(data.code,data.kind);case 'new-pack-item':return openModal('packaging-item',{kind:materialType});case 'new-pack-purchase':return openModal('packaging-purchase');case 'assign-pack':return openModal('packaging-order',{row:Number(data.row)});case 'receive-packaging':return mutation('/api/packaging/purchases/'+encodeURIComponent(data.id)+'/receive','PATCH',{});case 'goto-empaques':location.hash='empaques';return;case 'new-waste':return openModal('waste');case 'cfo-operation-new':return openModal('cfo-operation');
 case 'cfo-operation-edit':return openModal('cfo-operation',{id:data.id});
 case 'production-confirm-plan':return confirmProductionPlan(Number(data.row));case 'production-observation':return openModal('production-observation',{row:Number(data.row)});
 case 'production-work-order':return openModal('production-work-order',{row:Number(data.row)});
 case 'cfo-reset-simulation':cfoScenario={};return render();
 case 'quote':activeQuoteDraftId='';if(state.dataBackend==='postgres'){pendingAcceptedQuoteId='';quotePreset=null;return openModal('order-multi')}return openModal('quote');case 'quote-multi':activeQuoteDraftId='';pendingAcceptedQuoteId='';quotePreset=null;return openModal('order-multi');case 'quote-open':return openStoredQuote(data.id);case 'quote-image':return downloadStoredMultiQuote(data.id);case 'quote-accept':return startOrderFromQuote(quoteDraftsList().find(q=>q.id===data.id));case 'quote-send':case 'quote-draft-status':return changeQuoteStatus(data.id,id==='quote-send'?'Enviada':data.status);case 'quote-remove':return removeStoredQuote(data.id);case 'goto-compras':location.hash='compras';return;case 'goto-configuracion':location.hash='configuracion';return;case 'payment':return openModal('payment',{row:+data.row});case 'saving-deposit':return openModal('saving',{kind:'Depósito'});case 'saving-withdraw':return openModal('saving',{kind:'Retiro'});case 'expense':return openModal('expense',data.recurring?{recurringId:data.recurring}:{});case 'threshold':return openModal('threshold');case 'order-meta':return openModal('order-meta',{row:+data.row});case 'edit-order':return openEditOrder(Number(data.row));case 'order-pricing':return openModal('order-pricing',{row:+data.row});case 'extras-setup':return activateExtras();case 'export':return exportBackup();case 'logout':return logoutApp();case 'goal-settings':return openModal('goal');case 'edit-month':return openModal('month');case 'paid-quotas':return openModal('quotas',{row:+data.row});case 'retry':return load()}}
async function changeQuoteStatus(id,status){
 try{await quoteDraftStatus(id,status);toast('Cotización actualizada');render()}
 catch(error){toast(error.message,true)}
}
async function removeStoredQuote(id){
 if(!confirm('¿Eliminar esta cotización? Esta acción no afecta los pedidos.'))return;
 try{await deleteQuoteDraftById(id);toast('Cotización eliminada');render()}
 catch(error){toast(error.message,true)}
}
function openStoredQuote(id){
 const draft=quoteDraftsList().find(x=>x.id===id);
 if(!draft)return toast('No se encontró la cotización.',true);
 if(draft.status==='Aceptada')return toast('Esta cotización ya fue aceptada y convertida en pedido.',true);
 activeQuoteDraftId=draft.id;
 if(draft.items?.length){const preset=multiPresetFromDraft(draft);if(!preset)return toast('Algún producto de esta cotización ya no existe en el Catálogo.',true);quotePreset=preset;pendingAcceptedQuoteId='';return openModal('order-multi')}
 openModal('quote',{code:draft.code,draft});
}
const options=(values,chosen='',placeholder='Seleccionar')=>`<option value="">${esc(placeholder)}</option>${values.map(v=>{const key=typeof v==='string'?v:v.value;const label=typeof v==='string'?v:v.label;return `<option value="${esc(key)}" ${String(key)===String(chosen)?'selected':''}>${esc(label)}</option>`}).join('')}`;
const field=(label,name,type='text',{value='',required=false,placeholder='',min='',step='',full=false,hint='',optionsList=null,readonly=false}={})=>`<label class="field ${full?'full':''}"><span>${esc(label)}</span>${optionsList?`<select name="${name}" ${required?'required':''}>${options(optionsList,value)}</select>`:type==='textarea'?`<textarea name="${name}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`:`<input type="${type}" name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${required?'required':''} ${readonly?'readonly':''} ${min!==''?`min="${min}"`:''} ${step!==''?`step="${step}"`:''}>`}${hint?`<span class="hint">${esc(hint)}</span>`:''}</label>`;
const colorsDrop=()=>state.inventory.map(i=>i.color);
const numberField=(label,name,config={})=>field(label,name,'number',{min:'0',step:'any',...config});
const productPersonalizationMarkup=product=>{
 const fields=product?.personalizationFields||[];
 return `<div class="customization-editor full"><p class="subtle-note">Crea hasta tres datos que solicitarás al cliente por producto, como nombre, dedicatoria o fecha. Se guardarán con el pedido sin afectar los costos. Para extras con precio y consumo de materiales, utiliza «Extra opcional».</p>
 ${[0,1,2].map(i=>{const entry=fields[i]||{};return `<div class="customization-row">
  <label class="field"><span>Dato ${i+1} que pedirás</span><input type="text" name="customLabel${i}" maxlength="70" value="${esc(entry.label||'')}" placeholder="Ej. Nombre a imprimir"></label>
  <label class="field"><span>Tipo de dato</span><select name="customType${i}">${[['text','Texto corto'],['textarea','Texto largo'],['date','Fecha']].map(([value,label])=>`<option value="${value}" ${(entry.type||'text')===value?'selected':''}>${label}</option>`).join('')}</select></label>
  <label class="field"><span>Ejemplo / ayuda</span><input type="text" name="customPlaceholder${i}" maxlength="140" value="${esc(entry.placeholder||'')}" placeholder="Ej. Emma"></label>
  <label class="field customization-required"><span>¿Es obligatorio?</span><span class="check-line"><input type="checkbox" name="customRequired${i}" ${entry.required?'checked':''}> Sí, pedir al cliente</span></label>
  </div>`}).join('')}</div>`;
};
const submitFooter=(label)=>`<div class="form-foot"><button class="button" type="button" data-modal-close>Cancelar</button><button class="button primary" type="submit">${icon('check')}${label}</button></div><div class="form-error" id="modalError"></div>`;
function contentModal(kind,context){const colors=colorsDrop();const g=state.goal;
 if(kind==='receipt'){
  const order=state.sales.find(o=>Number(o.row)===Number(context.row));
  if(!order)return {title:'Pedido no encontrado',form:'<p>Actualiza la lista e intenta nuevamente.</p>'};
  const data=saleReceiptData(order),src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(saleReceiptSvg(data));
  return {title:'Comprobante · Pedido #'+(order.row-5),hint:'Imagen comercial lista para descargar o compartir. No es una boleta tributaria.',form:'<div class="full receipt-preview-wrap"><img id="saleReceiptPreview" src="'+src+'" alt="Comprobante de venta ImpresionArt3D" style="display:block;width:100%;max-width:560px;margin:0 auto;border-radius:18px;box-shadow:0 12px 36px #51443722"><div class="quote-buttons receipt-actions"><button type="button" class="button primary" id="downloadSaleReceipt" disabled>Preparando imagen…</button><button type="button" class="button light" id="shareSaleReceipt" disabled>Enviar al cliente</button></div><p class="subtle-note" id="saleReceiptStatus" role="status">Preparando PNG…</p></div>'};
 }
 if(kind==='crm-contact')return crmContactModal(state,context,{esc});
 if(kind==='fleet-printer')return fleetPrinterModal(state,context,{esc});
 if(kind==='production-observation')return productionObservationModal(state,context,{esc,clp});
 if(kind==='production-work-order')return productionWorkOrderModal(state,context,{esc,clp});
 if(kind==='cfo-operation')return cfoOperationModal(state,cfoOperations().find(x=>x.id===context.id)||null);
 if(kind==='order-edit'){
  const order=state.sales.find(o=>Number(o.row)===Number(context.row));
  if(!order)return {title:'Pedido no encontrado',form:'<p>Vuelve a Mis pedidos.</p>'};
  return {title:'Editar pedido #'+(order.row-5)+' · '+esc(order.client),
   hint:order.status==='Impreso'?'Puedes corregir artículos, colores y cantidades de este pedido impreso. Al guardar, se recalcularán sus consumos y costos; revisa que representen lo que realmente fabricaste. Los pagos se conservan.':'Agrega o quita artículos, cambia cantidades, colores y precios. Se conservarán el número de pedido, los abonos y los empaques asignados.',
   form:renderMultiOrderForm(state,editOrderPreset(order),{field,numberField,submitFooter,today})};
 }
 if(kind==='order-multi')return {
  title:'Nuevo pedido · varios productos',
  hint:'Agrega todos los artículos del cliente, sus cantidades y precios acordados. Un solo cobro y número de pedido.',
  form:renderMultiOrderForm(state,quotePreset||{},{field,numberField,submitFooter,today})+'<div class="full settings-note receipt-opt-in"><label class="check-line"><input type="checkbox" name="sendReceipt" value="yes" checked><span><strong>Generar comprobante al guardar</strong><br>Preparar la imagen de venta para enviársela al cliente.</span></label><small>El comprobante se puede volver a generar desde el pedido.</small></div><div class="full settings-note quote-from-order"><strong>¿Todavía no es un pedido?</strong><p>Usa este mismo formulario para cotizar: no reserva materiales ni crea ventas.</p><div class="button-row"><button type="button" class="button light" id="saveMultiQuote">Guardar como cotización</button><button type="button" class="button light" id="imageMultiQuote">Descargar imagen de cotización</button></div></div>'};
 if(kind==='order-pricing'){
  const order=state.sales.find(x=>x.row===Number(context.row));
  if(!order)return {title:'Pedido no encontrado',form:'<p>Actualiza la pantalla.</p>'};
  return {title:'Editar precios · Pedido #'+(order.row-5),hint:'Ajusta los precios de venta o agrega un recargo urgente, sin modificar el Catálogo.',
   form:renderOrderPricingForm(order,{esc,clp,amount,field,numberField,submitFooter})};
 }
 if(kind==='change-history')return {title:'Historial de cambios'+(context.ref?' · '+esc(context.ref):''),hint:'Qué cambió y cuándo. Se conservan los últimos movimientos.',form:historyMarkup(filterChanges(state.changeLog,{entity:context.entity,ref:context.ref}),{esc,limit:60})};
 if(kind==='client-detail')return {title:'Ficha del cliente · '+esc(context.name||''),hint:'Historial de pedidos, pagos y acciones rápidas.',form:clientDetailMarkup(state,context.name||'',viewHelpers())};
 if(kind==='catalog-detail'){const p=state.products.find(x=>x.code===context.code&&!x.isVariant);return {title:esc(p?.name||'Producto'),hint:'Información, variantes y clasificación de este producto.',form:productDetail(state,context.code,{esc,clp,amount,icon,favorites:[...favoriteCodes]})};}
 if(kind==='quote'){
  const draft=context.draft||null;const p=state.products.find(p=>p.code===context.code&&p.active!==false)||state.products.find(p=>p.active!==false);return {title:draft?'Editar cotización · '+esc(draft.customer):'Cotización para tu cliente',hint:'Genera una cotización y una imagen cálida para enviar por WhatsApp.',form:`<div class="quote-welcome full"><strong>Una cotización hecha con cariño</strong><span>Guarda un borrador, retómalo después y comparte la imagen cuando esté lista.</span></div>${field('Nombre del cliente','quoteClient','text',{value:draft?.customer||'',full:true,required:true,placeholder:'Ej. María González'})}${field('WhatsApp del cliente (opcional)','quotePhone','tel',{value:draft?.phone||'',placeholder:'56912345678'})}${field('Producto','baseCode','select',{optionsList:baseProducts().map(p=>({value:p.code,label:p.name})),value:p?.baseCode||p?.code||'',required:true,full:true})}${field('Variante / receta','code','select',{optionsList:variantOptions(p?.baseCode||p?.code),value:p?.code||'',required:true,full:true})}${numberField('Cantidad','quantity',{value:draft?.quantity||1,min:1,step:1,required:true})}${numberField('Precio unitario ($)','price',{value:draft?.price??p?.price??0,min:1,step:1,required:true})}${field('Color 1','color1','select',{optionsList:colors,value:draft?.colors?.[0]||p?.colors?.[0]?.color||''})}${field('Color 2','color2','select',{optionsList:colors,value:draft?.colors?.[1]||p?.colors?.[1]?.color||''})}${field('Color 3','color3','select',{optionsList:colors,value:draft?.colors?.[2]||p?.colors?.[2]?.color||''})}<section class="quote-photo-box full" id="quotePhotoBox" hidden>
  <div class="quote-photo-heading"><span aria-hidden="true">▧</span><div><h3>¿Incluye fotografía impresa?</h3><p>Selecciona lo que solicitó el cliente.</p></div></div>
  <div class="quote-photo-radio" role="group" aria-label="Fotografía impresa">
   <label><input name="quotePhotoMode" type="radio" value="no" checked><span>Sin foto</span></label>
   <label><input name="quotePhotoMode" type="radio" value="yes"><span>Con foto impresa</span></label>
  </div>
  <div class="quote-photo-extra" id="quotePhotoExtra" hidden>
   ${numberField('Unidades con fotografía','quotePhotoQty',{value:draft?.photoUnits||0,min:0,step:1})}
   <div class="quote-photo-amount" id="quotePhotoAmount">Adicional: $0</div>
  </div>
  <p class="quote-photo-hint" id="quotePhotoHint">Sin foto: no se cobra ni consume papel fotográfico.</p>
 </section>${field('Empaque (opcional)','packCode','select',{optionsList:(state.packaging?.items||[]).filter(x=>x.active).map(x=>({value:x.code,label:x.name+' · '+clp(x.unitCost)+'/un.'}))})}${numberField('Unidades de empaque para toda la cotización','packQty',{value:draft?.packQty||0,min:0,step:1})}${field('¿Venta con boleta?','boleta','select',{value:draft?.boleta||'No',optionsList:['No','Sí']})}${numberField('Margen de ganancia deseado (%)','targetMarginPct',{value:draft?.targetMarginPct??35,min:0,max:94,step:1,required:true})}${numberField('Horas disponibles por día','hoursPerDay',{value:draft?.hoursPerDay||readPrintHours(),min:1,step:.5,max:24,required:true})}${field('Fecha de la cotización','quoteDate','date',{value:draft?.quoteDate||today(),required:true})}${field('Fecha de entrega (editable)','quoteDelivery','date',{value:draft?.delivery||'',hint:'Opcional. Si la dejas vacía, se utilizará una fecha orientativa calculada.'})}<section class="quote-footer-editor full" id="quoteFooterEditor">
  <h3>Personalizar imagen de cotización</h3>
  <p>Puedes editar estos mensajes. La imagen se actualizará al recalcular, antes de descargarla o compartirla.</p>
  ${field('Mensaje de agradecimiento','quoteThanks','text',{value:draft?.thanksText||DEFAULT_QUOTE_THANKS,full:true,required:true})}
  ${field('Condición de pago / abono','quotePayment','textarea',{value:draft?.paymentText||DEFAULT_QUOTE_PAYMENT,full:true,required:true})}
 </section>${field('Observaciones para el cliente','quoteNotes','textarea',{value:draft?.notes||'',full:true,placeholder:'Ej. Nombre personalizado o condiciones de entrega'})}<div class="full quote-result" id="quoteResult"><p>Calcula los valores para generar la imagen del cliente.</p></div><div class="quote-draft-toolbar full">
 <button type="button" class="button primary" id="saveQuoteDraft">Guardar borrador</button>
 <button type="button" class="button light" id="saveQuoteSent">Guardar como enviada</button>
 <a href="#cotizaciones" class="button light" id="viewAllQuotes">Ver mis cotizaciones</a>
 </div><p class="quote-draft-hint full">Guardar no genera un pedido ni reserva filamento o papel fotográfico.</p>${submitFooter('Calcular cotización')}`};
 }

 if(kind==='order-note'){
  const o=state.sales.find(x=>Number(x.row)===Number(context.row));
  if(!o)return {title:'Pedido no encontrado',form:'<p>Actualiza la lista e intenta nuevamente.</p>'};
  return {title:'Observaciones · Pedido #'+(o.row-5),
   hint:'Escribe nombres, colores, fotografías y detalles personalizados. Se mostrarán en la tarjeta del pedido.',
   form:`${field('Personalización / observaciones','detail','textarea',{value:o.detail||'',full:true,
    placeholder:'Ej. Nombre de la esfera: Emilia. Color blanco. Incluir fotografía.'})}
    <p class="hint full">Estas observaciones no cambian precios, stock ni cobros.</p>
    ${submitFooter('Guardar observaciones')}`};
 }
 if(kind==='group-size-wizard'){
  return {title:'Agrupar productos por tamaño',
   hint:'Une varios productos existentes que sean el mismo diseño, con medidas diferentes.',
   form:sizeGroupWizardMarkup(state,{esc,field,numberField,submitFooter})};
 }
 if(kind==='group-existing-size'){
  const base=state.products.find(p=>p.code===context.code&&!p.isVariant&&p.active!==false&&!p.archivedAt);
  if(!base)return {title:'Producto no encontrado',form:'<p>Vuelve al Catálogo.</p>'};
  const candidates=state.products.filter(p=>p.code!==base.code&&!p.isVariant&&p.active!==false&&!p.archivedAt
   &&p.category===base.category&&!state.products.some(v=>v.isVariant&&v.baseCode===p.code));
  if(!candidates.length)return {title:'Agrupar por tamaño',hint:'No hay otros productos principales de esta categoría que se puedan agrupar.',form:'<p>Para crear otra medida, utiliza el botón Nuevo tamaño de la ficha.</p>'};
  const guess=p=>{
   const text=(p?.dimensions||'')+' '+(p?.name||'');
   const m=text.match(/(\d+(?:[.,]\d+)?)\s*(cm|mm)\b/i);
   return p?.sizeCm||(m?Number(m[1].replace(',','.'))/(m[2].toLowerCase()==='mm'?10:1):'');
  };
  const proposed=base.sizeVariantGroup?base.name:base.name.replace(/\s+\d+(?:[.,]\d+)?\s*cm\s*$/i,'');
  return {title:'Agrupar productos existentes por tamaño',
   hint:'Conservaremos códigos, precios, gramos, horas, fotografías y pedidos anteriores de ambos productos.',
   form:`<div class="form-summary full"><span>Producto principal</span><strong>${esc(base.name)} · ${esc(base.code)}</strong></div>
    <input type="hidden" name="baseCode" value="${esc(base.code)}">
    ${field('Nombre del grupo','groupName','text',{value:proposed,required:true,full:true,hint:'Ejemplo: Cristo, sin indicar medidas en el nombre'})}
    ${numberField('Tamaño del producto principal (cm)','baseSizeCm',{value:guess(base),min:0.01,max:200,step:0.01,required:true})}
    ${field('Producto existente que deseas incorporar','sourceCode','select',{
     optionsList:candidates.map(p=>({value:p.code,label:p.name+' · '+p.code})),value:candidates[0].code,required:true,full:true})}
    ${numberField('Tamaño del producto incorporado (cm)','sourceSizeCm',{value:guess(candidates[0]),min:0.01,max:200,step:0.01,required:true})}
    <div class="settings-note full">No se eliminan productos ni ventas. La operación conserva los costos e importes históricos. Asegúrate de que ambos artículos sean el mismo diseño en diferentes medidas.</div>
    ${submitFooter('Agrupar estos productos')}`};
 }

 if(kind==='variant'||kind==='variant-edit'){
  const target=kind==='variant-edit'?state.products.find(p=>p.code===context.code&&p.isVariant):null;
  const base=state.products.find(p=>p.code===(target?.baseCode||context.baseCode)&&!p.isVariant);
  if(!base)return {title:'Producto no encontrado',form:'<p>Vuelve al Catálogo.</p>'};
  const model=target||base,editing=!!target,bySize=Boolean(base.sizeVariantGroup);
  return {title:bySize?(editing?'Editar tamaño':'Nuevo tamaño'):(editing?'Editar variante':'Nueva variante'),
   hint:bySize?'Cada tamaño conserva su propia receta, precio, horas de impresión y medidas.':'Cada variante tiene sus propios gramos y precio. En colores a elección, el cliente puede elegirlos al comprar.',form:`
   <div class="form-summary full"><span>Producto principal</span><strong>${esc(base.name)}</strong></div>
   <input type="hidden" name="baseCode" value="${esc(base.code)}">
   ${bySize?
     `<input type="hidden" name="label" value="${esc(target?.variantLabel||'Nuevo tamaño')}">
     ${numberField('Tamaño (cm)','sizeCm',{value:target?.sizeCm||'',min:0.01,max:200,step:0.01,required:true,full:true})}
     ${field('Medidas detalladas','dimensions','text',{value:target?.dimensions||'',full:true,placeholder:'Ej. 15 cm alto'})}`:
     field('Nombre de la variante','label','text',{value:target?.variantLabel||'',required:true,full:true,placeholder:'Ej. Blanco + Dorado, 1 color a elección'})}
   ${field('Tipo de variante','mode','select',{value:target?.variantMode||'LIBRE',optionsList:[{value:'LIBRE',label:'Colores a elección del cliente'},{value:'FIJA',label:'Colores fijos de esta receta'}],full:true})}
   <div class="form-section-title">Filamento por unidad · hasta 3 colores</div>
   ${[0,1,2].map(i=>`${field('Color sugerido '+(i+1),'color'+i,'select',{optionsList:colors,value:model.colors[i]?.color||''})}${numberField('Gramos '+(i+1),'grams'+i,{value:model.colors[i]?.grams||'',min:0,step:.1,placeholder:i?'Opcional':'Ej. 82'})}`).join('')}
   <div class="form-summary full" id="gramsSummary"><span>Gramos por unidad</span><strong>${amount(model.grams)} g</strong></div>
   <div class="form-section-title">Precio y tiempo</div>
   ${numberField('Precio de esta variante ($)','price',{value:model.price||0,min:1,step:1,required:true})}
   ${numberField('Horas de impresión','hours',{value:model.hours||0,min:0,step:.1})}
   ${field('Disponibilidad','active','select',{value:target?.active===false?'false':'true',optionsList:[{value:'true',label:'Activa para nuevos pedidos'},{value:'false',label:'Inactiva (conservar historial)'}],full:true})}
   ${submitFooter(editing?'Actualizar variante':'Crear variante')}`};
 }


 if(kind==='packaging-item'){
  return {title:'Nuevo material',hint:'Puedes registrar un empaque o un insumo adicional como papel fotográfico. La existencia inicial no crea una compra duplicada.',form:`
   ${field('Tipo de material','kind','select',{value:context.kind||'insumo',optionsList:[{value:'insumo',label:'Insumo: papel fotográfico, imanes, tarjeta'},{value:'empaque',label:'Empaque: bolsa, caja o etiqueta'}],full:true})}${field('Nombre del material','name','text',{required:true,full:true,placeholder:'Ej. Papel fotográfico A4 brillante'})}
   ${numberField('Stock inicial (unidades)','initial',{value:0,min:0,step:1,required:true})}
   ${numberField('Costo inicial por unidad ($)','initialUnitCost',{value:0,min:0,step:1,hint:'Indica el costo de cada unidad de papel o empaque que ya tienes.'})}
   ${numberField('Avisar cuando queden menos de','minimum',{value:10,min:0,step:1,required:true})}
   ${submitFooter('Guardar material')}`};
 }
 if(kind==='packaging-purchase'){
  const items=(state.packaging?.items||[]).filter(x=>x.active);
  if(!items.length)return {title:'Primero crea un material',hint:'Para registrar una compra de bolsas o papel, primero crea su tipo en el inventario.',form:'<div class="settings-note full">Aún no hay materiales creados.</div><button type="button" class="button primary" data-create-pack>Crear primer material</button>'};
  return {title:'Comprar material',hint:'Registra hojas, bolsas o unidades y precio total. Solo aumentará el stock físico al marcar la compra como recibida.',form:`
   ${field('Material','code','select',{optionsList:items.map(x=>({value:x.code,label:x.name})),required:true,full:true})}
   ${field('Fecha de compra','date','date',{value:today(),required:true})}
   ${field('Proveedor','supplier','text',{required:true,placeholder:'Ej. Papelera o MercadoLibre'})}
   ${numberField('Unidades compradas','quantity',{value:10,min:1,step:1,required:true})}
   ${numberField('Total pagado por las unidades ($)','total',{min:1,step:1,required:true})}
   ${field('Nota','note','text',{placeholder:'Ej. Bolsas 15×20, 1 paquete',full:true})}
   <label class="field full check-line"><input type="checkbox" name="received" checked style="min-height:auto;width:auto"><span>Ya recibí físicamente esta compra</span></label>
   ${submitFooter('Guardar compra')}`};
 }
 if(kind==='packaging-order'){
  const o=state.sales.find(x=>x.row===context.row),items=(state.packaging?.items||[]).filter(x=>x.active&&x.kind!=='insumo'),bags=(o?.packaging||[]).filter(x=>items.some(p=>p.code===x.code));
  if(!o)return {title:'Pedido no encontrado',form:'<p>Vuelve a la lista de pedidos.</p>'};
  return {title:'Bolsas y cajas · Pedido #'+(o.row-5),hint:'Corrige cuántas bolsas y cajas realmente entregarás. El costo, la utilidad y el inventario se actualizan sin registrar una compra nueva.',form:`
   <div class="form-summary full"><span>${esc(o.product)}</span><strong>${esc(o.client)}</strong></div>
   <div class="order-pack-explainer full"><strong>${amount(o.quantity)} productos en el pedido</strong><p>Las bolsas no tienen que ser una por producto. Puedes entregar 4 productos en 1 bolsa o en 4 bolsas; registra la cantidad que usarás.</p><p>Asignadas actualmente: <strong>${bags.length?bags.map(x=>amount(x.quantity)+' × '+esc(x.name)).join(' · '):'Ninguna'}</strong></p></div><div class="form-section-title">Bolsas y cajas asignadas</div>
   ${[0,1,2].map(i=>`<div class="order-pack-entry full">${field('Tipo de empaque '+(i+1),'packCode'+i,'select',{optionsList:items.map(x=>({value:x.code,label:x.name+' · '+amount(x.available+(bags.find(p=>p.code===x.code)?.quantity||0))+' disponibles'})),value:bags[i]?.code||''})}${numberField('Bolsas o cajas usadas','packQty'+i,{value:bags[i]?.quantity||0,min:0,step:1,placeholder:i?'0':'Ej. 4'})}</div>`).join('')}
   <div class="settings-note full">Ejemplo: si antes anotaste 1 bolsa y en realidad entregaste 4, cambia 1 por 4 y guarda. Solo se modifica este pedido. No cambian tus compras ni las 500 bolsas adquiridas.</div>
   ${submitFooter('Actualizar bolsas del pedido')}`};
 }

 if(kind==='payment'){
  const o=state.sales.find(x=>x.row===context.row);
  if(!o)return {title:'Pedido no encontrado',form:''};
  return {title:'Registrar pago · '+esc(o.client),hint:'El saldo se actualiza sin confundir la fecha del pedido con la fecha real del cobro.',form:`<div class="form-summary full"><span>Falta por pagar</span><strong>${o.balance==null?'Requiere conciliación':clp(o.balance)}</strong></div>${numberField('Monto recibido ($)','amount',{value:o.balance??0,min:1,step:1,required:true})}${field('Fecha efectiva del pago','date','date',{value:today(),required:true})}${field('Nota / transferencia','note','text',{placeholder:'Opcional',full:true})}${submitFooter('Guardar pago')}`};
 }
 if(kind==='saving')return {title:context.kind==='Retiro'?'Retirar del fondo':'Apartar dinero para la máquina',hint:'Solo contará como ahorrado lo que efectivamente hayas reservado.',form:`${field('Movimiento','kind','select',{value:context.kind||'Depósito',optionsList:['Depósito','Retiro']})}${numberField('Monto ($)','amount',{min:1,step:1,required:true})}${field('Fecha','date','date',{value:today(),required:true})}${field('Nota','note','text',{full:true,placeholder:'Ej. Fondo nueva impresora'})}<div class="form-summary full"><span>Saldo actual del fondo</span><strong>${clp(state.goal.actualSaved)}</strong></div>${submitFooter('Registrar movimiento')}`};
 if(kind==='expense'){
  const fixed=(state.extras?.recurringExpenses||[]).find(t=>t.id===context.recurringId&&t.active!==false);
  return {title:fixed?'Registrar gasto fijo del mes':'Registrar gasto del negocio',hint:fixed?'Confirma el monto de este mes (por ejemplo, la cuenta de luz cambia).':'Solo gastos adicionales: no repitas el filamento o los materiales ya incluidos en cada producto.',
   form:`${fixed?`<input type="hidden" name="recurringId" value="${esc(fixed.id)}">`:''}${field('Descripción','note','text',{required:true,full:true,value:fixed?.note||'',placeholder:'Ej. Publicidad en Instagram, arriendo del taller',readonly:Boolean(fixed)})}${field('Categoría','category','select',{value:fixed?.category||'Otros',optionsList:BUSINESS_EXPENSE_CATEGORIES})}${numberField('Monto ($)','amount',{value:fixed?.amount||'',min:1,step:1,required:true})}${field('Fecha','date','date',{value:today(),required:true})}${fixed||state.dataBackend!=='postgres'?'':'<label class="field full check-line"><input type="checkbox" name="recurring" style="min-height:auto;width:auto"><span>Se repite todos los meses (te lo recordaré en Finanzas)</span></label>'}${submitFooter('Guardar gasto')}`};}
 if(kind==='threshold'){const inv=state.inventory.find(x=>x.color===context.color)||state.inventory[0];return {title:'Mínimo de filamento',hint:'Recibirás una alerta cuando el disponible sea menor que el mínimo.',form:`${field('Color','color','select',{optionsList:colors,value:inv?.color||''})}${numberField('Stock mínimo (g)','grams',{value:inv?.minimum??200,min:0,step:1,required:true})}${submitFooter('Guardar mínimo')}`};}
 if(kind==='order-meta'){const o=state.sales.find(x=>x.row===context.row);return {title:'Contacto y entrega',hint:esc(o?.client),form:`${field('WhatsApp (con código de país)','phone','tel',{value:o?.phone||'',placeholder:'Ej. 56912345678'})}${field('Entrega comprometida','delivery','date',{value:o?.delivery?dateToInput(o.delivery):'',full:true})}${submitFooter('Guardar contacto')}`};}
 if(kind==='order'){const p=state.products.find(x=>x.code===quotePreset?.code&&x.active!==false)||state.products.find(x=>x.active!==false),c=p?.colors||[];const enabled=state.features?.extraStorage;
 return {title:'Nuevo pedido',hint:enabled?'Agrega el pedido y registra los cobros después, con su fecha real.':'Si deseas contacto y cobros parciales, activa los datos adicionales desde Configuración.',form:`${field('Producto','baseCode','select',{optionsList:baseProducts().map(p=>({value:p.code,label:p.name})),value:p?.baseCode||p?.code||'',required:true,full:true})}${field('Variante / receta','code','select',{optionsList:variantOptions(p?.baseCode||p?.code),value:p?.code||'',required:true,full:true})}${field('Cliente','client','text',{required:true,value:quotePreset?.client||'',placeholder:'Nombre del cliente'})}${field('Fecha','date','date',{value:today(),required:true})}${numberField('Cantidad','quantity',{value:quotePreset?.quantity||1,min:1,step:1,required:true})}${numberField('Precio unitario ($)','price',{value:quotePreset?.unitPrice||p?.price||0,min:1,step:1,required:true})}${field('Color 1','color1','select',{optionsList:colors,value:quotePreset?.colors?.[0]||c[0]?.color||''})}${field('Color 2','color2','select',{optionsList:colors,value:quotePreset?.colors?.[1]||c[1]?.color||''})}${field('Color 3','color3','select',{optionsList:colors,value:quotePreset?.colors?.[2]||c[2]?.color||''})}${field('Boleta','boleta','select',{value:quotePreset?.boleta||'No',optionsList:['No','Sí']})}${enabled?'<input type="hidden" name="payment" value="Pendiente">':field('Pago','payment','select',{value:'Pendiente',optionsList:['Pendiente','Abono','Pagado']})}${field('Estado del pedido','status','select',{value:'Por hacer',optionsList:['Por hacer','Imprimiendo','Impreso','Por entregar','Entregado','Cancelado']})}${enabled?field('WhatsApp del cliente','phone','tel',{value:quotePreset?.phone||'',placeholder:'Ej. 56912345678'})+field('Fecha comprometida de entrega','delivery','date',{value:quotePreset?.delivery||''}):''}${field('Detalle u observación','detail','textarea',{value:quotePreset?.detail||'',full:true,placeholder:'Ej. nombre, cambio de terminación, etc.'})}<div class="form-summary full" id="orderSummary"><span>Material estimado</span><strong>${amount(p?.grams||0)} g</strong></div>${submitFooter('Guardar pedido')}<div class="full settings-note receipt-opt-in"><label class="check-line"><input type="checkbox" name="sendReceipt" value="yes" checked><span><strong>Generar comprobante al guardar</strong><br>Preparar la imagen de venta para enviársela al cliente.</span></label></div>`};}

 if(kind==='product'||kind==='product-edit'){
 const p=kind==='product-edit'?state.products.find(x=>x.row===context.row):null;
 const seed=p||context.costPreset||null;
 return {title:p?'Editar producto':'Nuevo producto',hint:p?'Los cambios de gramos o costos también pueden recalcular pedidos anteriores.':context.costPreset?'Datos precargados desde la Calculadora de costos. Revisa la receta antes de guardar; aún no existe este producto.':'Agrupa cada color junto a sus gramos, como en tu Catálogo.',form:`<div class="product-image-editor full"><div class="product-image-preview ${seed?.imageUrl?'has-image':''}" id="imagePreview">${seed?.imageUrl?`<img src="${esc(p.imageUrl)}" alt="${esc(p.name||'Producto')}">`:`${icon('package')}<span>Sin imagen</span>`}</div><input type="hidden" name="imageUrl" value="${esc(seed?.imageUrl||'')}"><input type="hidden" name="imagePublicId" value="${esc(seed?.imagePublicId||'')}"><input type="file" id="imageFile" accept="image/*" hidden><div class="image-actions"><button class="button" type="button" id="imageUploadBtn">${icon('plus')} Subir imagen</button><button class="button light" type="button" id="imageRemoveBtn">Quitar imagen</button></div><div class="hint" id="imageUploadState">Para un producto nuevo, sube la imagen y luego presiona Guardar producto. Si ya existe, puedes cambiar su foto aquí.</div></div>${field('Código','code','text',{value:seed?.code||'',required:true,readonly:!!p,placeholder:'Ej. ESFERA-01',hint:p?'Identificador de referencia. No se cambia para mantener vinculados pedidos y costos.':'Se completa sola con el nombre; puedes cambiarla (letras, números, - o _).'})}${field('Nombre del producto','name','text',{value:seed?.name||'',required:true,placeholder:'Ej. Esfera navideña'})}${field('Medidas','dimensions','text',{value:seed?.dimensions||'',placeholder:'Ej. 10 × 10 × 10 cm'})}${seed?.sizeVariantGroup?numberField('Tamaño de esta presentación (cm)','sizeCm',{value:p.sizeCm||'',min:0.01,max:200,step:0.01,required:true}):''}${state.dataBackend==='postgres'?`<fieldset class="field full color-palette"><legend>Colores disponibles para fabricar este producto</legend>
  <p class="hint">Selecciona los colores que el cliente podrá elegir. Esto es distinto de la receta (gramos por unidad) que defines abajo.</p>
  <div class="catalog-palette-options">${(state.inventory||[]).map(c=>`<label class="palette-choice"><input type="checkbox" name="allowedColors" value="${esc(c.color)}" ${(seed?.allowedColors||[]).includes(c.color)?'checked':''}><span>${esc(c.color)}</span></label>`).join('')}</div>
  <small class="hint">Sin colores marcados = permitir todos los que tengas registrados.</small>
  </fieldset>`:''}${numberField('Precio de venta ($)','price',{value:seed?.price||0,required:true,min:1,step:1,placeholder:'5000'})}<div class="form-section-title">Receta de impresión · gramos por unidad</div>${state.dataBackend==='postgres'?'<p class="hint full">Aquí registra el color de referencia y sus gramos. Si esta esfera usa 11 g de Blanco, déjalo como receta; arriba puedes marcar Rojo, Amarillo y Blanco como opciones para el cliente.</p>':''}${[0,1,2].map(i=>`${field('Color '+(i+1),'color'+i,'select',{optionsList:colors,value:seed?.colors[i]?.color||''})}${numberField('Gramos '+(i+1),'grams'+i,{value:seed?.colors[i]?.grams||'',placeholder:i?'Opcional':'Ej. 25',min:0,step:0.1})}`).join('')}<div class="form-summary" id="gramsSummary"><span>Gramos totales por unidad</span><strong>${amount(seed?.grams||0)} g</strong></div><div class="form-section-title">Otros costos</div>${numberField('Horas de impresión','hours',{value:seed?.hours||0,step:0.1})}${state.dataBackend==='postgres'?`${field('Empaque por unidad','packCode','select',{value:isLegacyFixedSupply(seed,state.packaging?.items||[])?'':seed?.defaultPackaging?.code||'',optionsList:packagingChoices(state.packaging?.items||[]).map(x=>({value:x.code,label:x.name+' · '+clp(x.unitCost)+'/un.'})),hint:'Selecciona la bolsa o caja de cada unidad. Déjalo vacío si no lleva empaque.'})}${numberField('Unidades de empaque por producto','packQty',{value:isLegacyFixedSupply(p,state.packaging?.items||[])?1:seed?.defaultPackaging?.quantityPerUnit||1,min:1,step:1,hint:'Este consumo se calcula por cada producto. En el pedido podrás ajustarlo.'})}`:numberField('Otros costos ($)','extras',{value:seed?.extras||0,step:0.01,hint:'Insumos extra por unidad, distintos del filamento y los empaques.'})}${state.dataBackend==='postgres'?fixedSuppliesMarkup(seed,state.packaging?.items||[]):''}${state.dataBackend==='postgres'?'<div class="form-section-title">Insumo opcional para el cliente</div>':''}
${state.dataBackend==='postgres'?`
 ${field('Material de la opción','optionalSupplyCode','select',{value:seed?.optionalSupply?.code||'',optionsList:(state.packaging?.items||[]).filter(x=>x.kind==='insumo'&&x.active).map(x=>({value:x.code,label:x.name+' · '+clp(x.unitCost)+'/unidad'})),full:true,
 hint:'Este extra es opcional: solo se usa si el cliente lo solicita. Si el material siempre forma parte del producto, selecciónalo en el paso 5.'})}
 ${field('Nombre para mostrar en el pedido','optionalSupplyLabel','text',{value:seed?.optionalSupply?.label||'Fotografía impresa',full:true})}
 ${numberField('Consumo por foto (hojas o unidades)','optionalSupplyQty',{value:seed?.optionalSupply?.unitsPerSelection??1,min:0.0001,step:0.0001,required:false,hint:'Ejemplo: 1 si usas una hoja por fotografía o 0,25 si salen cuatro fotos por hoja.'})}
 ${numberField('Precio adicional al cliente por foto ($)','optionalSupplyPrice',{value:seed?.optionalSupply?.pricePerSelection??0,min:0,step:1,hint:'Puede ser $0 si la fotografía va incluida sin recargo.'})}
 `:''}
 ${state.dataBackend==='postgres'&&!p?.isVariant&&kind!==undefined&&!context.costPreset?sizeTableMarkup(p,p?state.products.filter(v=>v.isVariant&&v.baseCode===p.code&&v.sizeVariantGroup):[]):''}${state.dataBackend==='postgres'?productPersonalizationMarkup(seed)+nameReliefSectionMarkup(seed):''}${submitFooter(p?'Actualizar producto':'Guardar producto')}`};}
 if(kind==='purchase-packaging-link'){
  const p=state.purchases.find(x=>x.row===Number(context.row));
  if(!p||p.category!=='Insumos')return {title:'Compra no encontrada',form:'<p>Selecciona una compra de Insumos válida.</p>'};
  if(p.packagingLink)return {title:'Compra ya vinculada',form:'<p>Esta compra ya está asociada a Empaques. No se puede vincular dos veces.</p>'};
  const choices=[{value:'__new__',label:'+ Crear nuevo material'},...(state.packaging?.items||[]).filter(x=>x.active!==false).map(x=>({value:x.code,label:x.name}))];
  return {title:'Vincular compra a insumos o empaques',hint:'Usaremos la compra existente sin duplicar el gasto ni el pago.',
   form:`<div class="form-summary full"><span>${esc(p.description||'Compra de Insumos')} · ${amount(p.rolls)} paquete(s)</span><strong>${clp(p.total)} ya registrados</strong></div>
    ${field('Tipo de empaque o insumo','packagingCode','select',{value:'__new__',optionsList:choices,required:true,full:true})}
    ${field('Clasificación si es nuevo','packagingKind','select',{value:'empaque',optionsList:[{value:'empaque',label:'Empaque: bolsa o caja'},{value:'insumo',label:'Insumo: papel fotográfico u otro'}],full:true})}
    ${field('Nombre del nuevo tipo','packagingName','text',{value:p.description||'',placeholder:'Ej. Bolsa transparente 12 × 20',full:true})}
    ${numberField('Cantidad REAL de bolsas o unidades dentro de esta compra','packagingUnits',{value:'',min:1,step:1,required:true,full:true,placeholder:'Ej. 100',hint:'La cantidad 1 registrada en Compras puede representar un paquete. Indica cuántas bolsas incluye en total.'})}
    <div id="linkPackUnitPreview" class="form-summary full" role="status"><span>Costo aproximado por bolsa</span><strong>Completa la cantidad</strong></div>
    <div class="settings-note full">El importe de ${clp(p.total)} seguirá en Compras. Empaques recibirá las unidades físicas y su costo unitario para asignarlas a pedidos. No registres el pago una segunda vez.</div>
    ${submitFooter('Vincular compra existente')}`};
 }
 if(kind==='filament-color'){
  const filament=(state.inventory||[]).find(item=>item.color===context.color);
  if(!filament)return {title:'Filamento no encontrado',form:'<p>Actualiza el inventario.</p>'};
  return {title:'Editar filamento · '+esc(filament.color),
    hint:'Puedes cambiar el nombre, la paleta y el acabado. Los colores de compras, recetas y pedidos se actualizarán sin alterar gramos ni valores históricos.',
    form:`<input type="hidden" name="color" value="${esc(filament.color)}">${field('Nombre del filamento','newName','text',{value:filament.color,required:true,full:true,hint:'Puedes corregir el nombre después de haber registrado compras y pedidos.'})}${filamentToneMarkup({name:filament.color,colorHex:filament.colorHex,tonePalette:filament.tonePalette,finish:filament.finish,esc})}${submitFooter('Guardar filamento')}`};
 }
 if(kind==='purchase')return {title:'Registrar compra',hint:'El filamento aumenta stock solo cuando marcas Recibido. Los otros artículos se registran como gastos o compras, pero aún no se descontarán por unidad.',form:`${field('Categoría','category','select',{value:context.category||'Filamento',optionsList:['Filamento','Insumos','Equipo','Herramientas','Otros']})}${field('Color del filamento','color','text',{value:context.color||'',placeholder:'Ej. Azul petróleo',hint:'Escribe el nombre del color nuevo o existente.'})}${state.dataBackend==='postgres'?filamentToneMarkup({esc}):''}${field('Proveedor','supplier','text',{required:true,placeholder:'Ej. MercadoLibre'})}${field('Fecha de compra','date','date',{value:today(),required:true})}${field('Descripción','description','text',{placeholder:'Ej. PLA azul, cajas 15×20',full:true})}${numberField('Cantidad (rollos o unidades)','rolls',{value:1,min:1,step:1,required:true})}${numberField('Gramos por rollo','gramsPerRoll',{value:1000,min:1,step:1})}${numberField('Total pagado ($)','total',{required:true,step:1,placeholder:'15000'})}${state.dataBackend==='postgres'?purchaseLinesMarkup():''}${field('¿Factura / boleta?','boleta','select',{value:'Sí',optionsList:['Sí','No']})}<label class="field full check-line"><input type="checkbox" name="received" style="min-height:auto;width:auto"><span>Ya lo recibí físicamente</span></label><div class="form-section-title">Forma de pago</div>${field('¿Cómo pagaste?','quotas','select',{value:'0',optionsList:[{value:'0',label:'Al contado'},...[2,3,4,6,9,12,18,24].map(n=>({value:String(n),label:n+' cuotas'}))]})}${field('Primera cuota','firstQuota','date',{value:today(),hint:'Las siguientes caen el mismo día de cada mes.'})}${numberField('Recargo o intereses ($)','surcharge',{value:0,min:0,step:1})}<label class="field full check-line" id="quotaExpenseRow" hidden><input type="checkbox" name="quotaExpense" checked style="min-height:auto;width:auto"><span>Contar cada cuota como gasto en el estado de resultado</span></label><p class="hint full" id="quotaPreview" aria-live="polite"></p>${submitFooter('Guardar compra')}`};

 if(kind==='waste')return {title:'Registrar material utilizado',hint:'Pruebas, soportes, calibraciones o impresiones fallidas.',form:`${field('Color','color','select',{optionsList:colors,required:true})}${field('Motivo','reason','select',{value:'Prueba',optionsList:['Prueba','Impresión fallida','Soportes / purga','Calibración','Otro']})}${field('Fecha','date','date',{value:today(),required:true})}${numberField('Gramos gastados','grams',{min:.01,step:.01,required:true,placeholder:'Ej. 6.86'})}${field('Comentario','notes','textarea',{full:true,placeholder:'Ej. impresión fallida de prueba'})}${submitFooter('Descontar del inventario')}`};
 if(kind==='goal')return {title:'Mi próxima máquina',hint:'Puedes modificar el porcentaje y tu meta de ahorro.',form:`${field('Máquina o modelo','machine','text',{value:g.machine||'',full:true,placeholder:'Ej. Nueva impresora multicolor'})}${numberField('Precio de la máquina ($)','price',{value:g.price||0,step:1,min:0})}${numberField('Ahorro que ya tenía ($)','initialSaved',{value:g.initialSaved||0,step:1,min:0})}${numberField('Porcentaje de ahorro sobre ventas','percent',{value:(g.percent||.1)*100,step:1,min:0,max:100,required:true,hint:'10 significa 10%. Puedes usar 15.'})}${numberField('Ventas mensuales proyectadas ($)','estimatedMonthlySales',{value:g.estimatedMonthlySales||0,step:1,min:0})}<div class="form-summary"><span>Ahorrado realmente</span><strong>${clp(g.actualSaved)}</strong></div>${submitFooter('Guardar meta')}`};
 if(kind==='month'){const m=state.months[monthIndex];return {title:'Gastos y ahorro real',hint:`Mes: ${m?.key||'nov 2026'}. Registra solo dinero efectivamente separado.`,form:`${numberField('Otros gastos del negocio ($)','expenses',{value:m.expenses||0,step:1})}${!state.features?.extraStorage?numberField('Ahorro realmente guardado ($)','saved',{value:m.saved||0,step:1}):'<div class="settings-note full">Para apartar o retirar ahorro usa la pestaña Ahorro. Se registra cada movimiento.</div>'}<div class="settings-note" style="grid-column:1/-1">No repitas los costos de filamento o electricidad que ya están incluidos en los productos.</div>${submitFooter('Actualizar mes')}`};}
 if(kind==='quotas'){const p=state.purchases.find(x=>x.row===context.row);return {title:'Cuotas pagadas',hint:esc(p?.description),form:`${numberField('Número de cuotas pagadas','paidQuotas',{value:p?.paidQuotas||0,min:0,step:1,required:true,hint:`De un total de ${p?.quotas||0} cuotas.`})}<div class="form-summary"><span>Saldo actual</span><strong>${clp(p?.quotaBalance||0)}</strong></div>${submitFooter('Guardar cuotas')}`};}
 return {title:'Nuevo registro',form:''};
}
function enhanceProductEditor(form,{simple=false}={}){
 const grid=form.querySelector('.form-grid');
 if(!grid)return;
 const find=name=>form.querySelector('[name="'+name+'"]')?.closest('.field');
 const build=(title,description,nodes)=>{
  const section=document.createElement('section');section.className='product-form-section';
  section.innerHTML='<div class="product-section-heading"><h3>'+title+'</h3><p>'+description+'</p></div>';
  const body=document.createElement('div');body.className='product-section-fields';
  nodes.filter(Boolean).forEach(node=>body.append(node));
  section.append(body);grid.append(section);return section;
 };
 const image=grid.querySelector('.product-image-editor');
 build('1. Información del producto','Fotografía, código, nombre y tamaño.',[
  image,find('code'),find('name'),find('dimensions'),find('sizeCm')
 ]);
 build('2. Precio de venta','Valor que utilizarás como sugerencia al crear pedidos.',[find('price')]);
 const sizeBox=grid.querySelector('.size-table');if(sizeBox)build('Tamaños y precios','¿Lo vendes en varias medidas? Agrégalas aquí, sin crear un producto por cada una.',[sizeBox]);
 const palette=grid.querySelector('.color-palette');
 if(palette)build('3. Colores disponibles para vender','Estos son los colores que el cliente podrá seleccionar en sus pedidos.',[palette]);
 const parts=recipe=>{};
 const recipeRows=[];
 for(let i=0;i<3;i++){
  const color=find('color'+i),grams=find('grams'+i);
  if(color||grams){
   const row=document.createElement('div');row.className='product-recipe-row';
   row.innerHTML='<strong>Parte '+(i+1)+'</strong>';
   if(color)row.append(color);
   if(grams)row.append(grams);
   recipeRows.push(row);
  }
 }
 const recipeSection=build('4. Receta para calcular costo','Indica cuántos gramos consume cada parte de UNA unidad. No define cuántas unidades solicita el cliente.',[
  ...recipeRows,grid.querySelector('#gramsSummary')
 ]);
 const packageFields=grid.querySelector('[name="packCode"]')?document.createElement('div'):null;
 if(packageFields){
  packageFields.className='product-packaging-control';
  packageFields.innerHTML='<div class="product-material-subheading"><div><strong>Empaque de entrega</strong><small>Bolsa, caja o envoltorio. No reemplaza los insumos fijos.</small></div><button type="button" class="button small light" id="createPackagingMaterial">+ Nuevo empaque</button></div><div class="product-packaging-grid"></div><p class="product-material-cost" id="packagingUnitCost" aria-live="polite"></p>';
  const pair=packageFields.querySelector('.product-packaging-grid');
  pair.append(find('packCode'),find('packQty'));
 }
 const inlineCreator=packageFields?document.createElement('div'):null;
 if(inlineCreator){
  inlineCreator.className='product-create-material';
  inlineCreator.id='inlineMaterialCreator';
  inlineCreator.hidden=true;
  inlineCreator.innerHTML='<div class="product-material-subheading"><div><strong id="inlineMaterialTitle">Nuevo material</strong><small>Se registrará en Insumos y empaques.</small></div></div><div class="product-create-fields"><label class="field"><span>Nombre del material</span><input id="inlineMaterialName" type="text" maxlength="120" placeholder="Ej. Bolsa de celofán 10 × 15"></label><label class="field"><span>Unidades que ya tienes</span><input id="inlineMaterialInitial" type="number" min="0" step="1" value="0"></label><label class="field"><span>Costo por unidad ($)</span><input id="inlineMaterialCost" type="number" min="0" step="0.01" value="0"></label></div><p class="hint">Si ya registraste una compra, vincúlala desde Compras en vez de sumar el mismo stock dos veces. También puedes crear un material con 0 unidades.</p><div class="product-create-actions"><button class="button light small" type="button" id="cancelInlineMaterial">Cancelar</button><button class="button primary small" type="button" id="saveInlineMaterial">Guardar material</button></div><p class="form-error" id="inlineMaterialError" role="status"></p>';
 }
 build('5. Tiempo y otros costos','Tiempo, empaque e insumos por unidad. Agrega imanes solo si el producto los utiliza; los extras opcionales van en el paso 6.',[
  find('hours'),packageFields,grid.querySelector('#fixedMaterialEditor'),inlineCreator,find('extras')
 ]);
 const extraSection=build('6. Extra opcional para el cliente','Actívalo solo si el cliente puede elegir un complemento.',[
  find('optionalSupplyCode'),find('optionalSupplyLabel'),find('optionalSupplyQty'),find('optionalSupplyPrice')
 ]);
 const customization=grid.querySelector('.customization-editor');
 const personalizationSection=customization?build('7. Datos de personalización','Actívalo para solicitar nombres, fechas o dedicatorias al vender.',[customization]):null;
 const nameReliefBox=grid.querySelector('.name-relief-editor');
 const nameReliefSection=nameReliefBox?build('8. Producto personalizable en 3D','Para adornos con el nombre del cliente en relieve: sube el diseño, ajusta los parámetros y prueba nombres.',[nameReliefBox]):null;
 bindRecipeParts(recipeSection);
 if(extraSection.querySelector('.product-section-fields')?.children.length){
  bindOptionalSection(extraSection,{label:'Ofrecer un complemento',enabled:!!form.elements.optionalSupplyCode?.value});
 }else extraSection.hidden=true;
 if(personalizationSection){
  const hasPersonalization=[...personalizationSection.querySelectorAll('input[name^="customLabel"]')].some(x=>x.value.trim());
  bindOptionalSection(personalizationSection,{label:'Solicitar datos al cliente',enabled:hasPersonalization});
 }
 if(nameReliefSection){
  bindOptionalSection(nameReliefSection,{label:'Es personalizable',enabled:!!form.elements.nr_json?.value});
  bindNameReliefEditor(form,{api,toast});
 }
 if(simple)bindQuickProductMode(form,grid);
 grid.querySelectorAll(':scope > .form-section-title,:scope > .hint').forEach(el=>el.remove());
 const footer=grid.querySelector('.form-foot');if(footer)grid.append(footer);
}
// Producto rápido: solo nombre, precio, colores con gramos y horas; el resto queda en «Opciones avanzadas».
function bindQuickProductMode(form,grid){
 const sections=[...grid.querySelectorAll(':scope > .product-form-section')];
 const hide=[];
 const info=sections[0];
 ['.product-image-editor','[name="dimensions"]','[name="sizeCm"]'].forEach(sel=>{const el=info?.querySelector(sel);if(el)hide.push(el.closest('.field')||el)});
 const timeSection=sections.find(x=>x.querySelector('[name="hours"]'));
 timeSection?.querySelectorAll('.product-section-fields > *').forEach(el=>{if(!el.querySelector('[name="hours"]')&&!el.matches('.field:has([name="hours"])'))hide.push(el)});
 sections.forEach(x=>{if(x.querySelector('.size-table,.color-palette,[name="optionalSupplyCode"],.customization-editor,.name-relief-editor'))hide.push(x)});
 const toggle=document.createElement('button');toggle.type='button';toggle.className='button light quick-product-toggle';
 const set=open=>{hide.forEach(el=>{el.hidden=!open;if(el.classList.contains('product-form-section')&&open)el.hidden=false});toggle.textContent=open?'Ocultar opciones avanzadas':'Opciones avanzadas (foto, empaque, extras, personalizable…)';toggle.setAttribute('aria-expanded',String(open))};
 toggle.addEventListener('click',()=>set(toggle.getAttribute('aria-expanded')!=='true'));
 const footer=grid.querySelector('.form-foot');
 grid.append(toggle);if(footer)grid.append(footer);
 set(false);
 const intro=document.createElement('p');intro.className='subtle-note quick-product-note';
 intro.textContent='Producto rápido: completa nombre, precio, color con gramos y horas. Lo demás es opcional y puedes editarlo después.';
 grid.prepend(intro);
}
function bindProductMaterialCreator(form,updateFixedChoices){
 const creator=form.querySelector('#inlineMaterialCreator');
 const packSelect=form.elements.packCode;
 const packQty=form.elements.packQty;
 if(!creator||!packSelect)return;
 const message=creator.querySelector('#inlineMaterialError');
 const saveButton=creator.querySelector('#saveInlineMaterial');
 const showPackagingCost=()=>{
  const material=(state.packaging?.items||[]).find(x=>x.code===packSelect.value);
  const enabled=!!material;
  if(packQty){
   packQty.disabled=!enabled;
   packQty.closest('.field').hidden=!enabled;
  }
  const summary=form.querySelector('#packagingUnitCost');
  if(summary)summary.textContent=enabled
   ?'Costo de empaque por producto: '+clp(Number(material.unitCost||0)*Number(packQty?.value||0))
   :packagingChoices(state.packaging?.items||[]).length
    ?'Sin empaque seleccionado. Puedes dejarlo así.'
    :'No hay empaques registrados todavía. Usa «Nuevo empaque» para añadir tu bolsa de celofán.';
 };
 const updateSelect=code=>{
  const previous=code||packSelect.value;
  packSelect.replaceChildren(new Option('Sin empaque',''),
   ...packagingChoices(state.packaging?.items||[]).map(x=>new Option(x.name+' · '+clp(x.unitCost)+'/un.',x.code)));
  packSelect.value=previous;
  if(packSelect.selectedIndex<0)packSelect.value='';
  if(code&&packQty)packQty.value='1';
  showPackagingCost();
 };
 const open=kind=>{
  creator.hidden=false;
  creator.dataset.kind=kind;
  creator.querySelector('#inlineMaterialTitle').textContent=kind==='empaque'?'Nuevo empaque':'Nuevo insumo fijo';
  creator.querySelector('#inlineMaterialName').value='';
  creator.querySelector('#inlineMaterialInitial').value='0';
  creator.querySelector('#inlineMaterialCost').value='0';
  message.textContent='';
  creator.querySelector('#inlineMaterialName').focus();
 };
 form.querySelector('#createPackagingMaterial')?.addEventListener('click',()=>open('empaque'));
 form.querySelector('#createFixedMaterial')?.addEventListener('click',()=>open('insumo'));
 creator.querySelector('#cancelInlineMaterial')?.addEventListener('click',()=>{creator.hidden=true});
 packSelect.addEventListener('change',showPackagingCost);
 packQty?.addEventListener('input',showPackagingCost);
 saveButton.addEventListener('click',async()=>{
  const kind=creator.dataset.kind;
  const name=creator.querySelector('#inlineMaterialName').value.trim();
  const initial=Number(creator.querySelector('#inlineMaterialInitial').value);
  const initialUnitCost=Number(creator.querySelector('#inlineMaterialCost').value);
  if(!name||!Number.isSafeInteger(initial)||initial<0||!Number.isFinite(initialUnitCost)||initialUnitCost<0||(initial>0&&initialUnitCost<=0)){
   message.textContent='Indica un nombre, unidades enteras y el costo positivo de cada unidad que ya tienes.';
   return;
  }
  saveButton.disabled=true;
  const productSave=form.querySelector('button[type="submit"]');
  if(productSave)productSave.disabled=true;
  message.textContent='Registrando material…';
  try{
   const result=await api('/api/packaging/items',{method:'POST',data:{kind,name,initial,initialUnitCost,minimum:0}});
   const updated=await api('/api/state?fresh=1');
   state.packaging=updated.packaging;
   updateSelect(kind==='empaque'?result.item?.code:'');
   updateFixedChoices(state.packaging?.items||[]);
   if(kind==='insumo'){
    const add=form.querySelector('#addFixedMaterial');
    if(add&&!add.disabled){
     add.click();
     const rows=form.querySelectorAll('[data-fixed-material-row]');
     const select=rows[rows.length-1]?.querySelector('[data-fixed-code]');
     if(select){select.value=result.item?.code||'';select.dispatchEvent(new Event('change',{bubbles:true}));}
    }
   }
   const optional=form.elements.optionalSupplyCode;
   if(optional){
    const previous=optional.value;
    optional.replaceChildren(new Option('Seleccionar',''),...(state.packaging?.items||[])
     .filter(x=>x.kind==='insumo'&&x.active!==false)
     .map(x=>new Option(x.name+' · '+clp(x.unitCost)+'/unidad',x.code)));
    optional.value=previous;
   }
   creator.hidden=true;
   toast('Material registrado. Tu producto sigue abierto para terminarlo.');
  }catch(error){message.textContent=error.message;toast(error.message,true)}
  finally{
   saveButton.disabled=false;
   if(productSave)productSave.disabled=false;
  }
 });
 updateSelect();
}

function openModal(kind,context={}){const conf=contentModal(kind,context);const wholePage=['order-multi','order-edit','quote'].includes(kind);$('#modalRoot').innerHTML=`<div class="modal-overlay ${wholePage?'order-workspace-page':''}" id="modalOverlay"><div class="modal-panel ${kind==='catalog-detail'?'catalog-detail-modal':(kind==='order-multi'||kind==='order-edit')?'order-editor-modal':(kind==='product'||kind==='product-edit')?'product-editor-modal':kind==='packaging-order'?'order-pack-modal':kind==='filament-color'?'filament-editor-modal':kind==='purchase'?'filament-purchase-modal':kind==='quote'?'warm-quote-modal':''}" role="dialog" aria-modal="true" aria-labelledby="modalHeading"><div class="modal-head"><div><h2 id="modalHeading">${conf.title}</h2><p>${conf.hint||''}</p></div><button type="button" class="close ${wholePage?'workspace-back':''}" data-modal-close aria-label="${wholePage?'Volver a pedidos':'Cerrar'}">${wholePage?'<span>← Volver a pedidos</span>':''}${icon('close')}</button></div><div class="modal-body"><form id="recordForm" data-kind="${kind}" data-row="${context.row||''}" data-code="${esc(context.id||context.code||'')}" data-return-to="${esc(context.returnTo||'')}"><div class="form-grid">${conf.form}</div></form></div></div></div>`;document.body.classList.add('modal-open');$('#modalOverlay').addEventListener('click',e=>{if(e.target.id==='modalOverlay')closeModal()});document.querySelectorAll('[data-modal-close]').forEach(btn=>btn.addEventListener('click',closeModal));
 if(kind==='production-observation')$('#recordForm').dataset.requestKey=crypto.randomUUID();
 if(kind==='purchase')bindQuotaPreview();
 if(kind==='production-work-order')$('#printWorkOrder')?.addEventListener('click',()=>window.print());
 if(kind==='change-history')$('#recordForm').addEventListener('submit',e=>e.preventDefault());
 if(kind==='client-detail'){
   $('#recordForm').addEventListener('submit',e=>e.preventDefault());
   $('#modalRoot').querySelectorAll('[data-detail-action]').forEach(btn=>btn.addEventListener('click',()=>{closeModal();action(btn.dataset.detailAction,btn.dataset)}));
 }else if(kind==='catalog-detail'){
   const save=()=>{const category=$('#catalogDetailCategory')?.value||'';return mutation('/api/categories/products/'+encodeURIComponent(context.code),'PATCH',{category})};
   $('#recordForm').addEventListener('submit',e=>{e.preventDefault();save()});
   $('#catalogSaveCategory')?.addEventListener('click',save);
   $('#modalRoot').querySelectorAll('[data-detail-action]').forEach(btn=>btn.addEventListener('click',()=>action(btn.dataset.detailAction,btn.dataset)));
 }else if(kind==='receipt')$('#recordForm').addEventListener('submit',e=>e.preventDefault());else $('#recordForm').addEventListener('submit',submitForm);
 bindFormValidation($('#recordForm'));
 if(kind==='receipt')bindSaleReceipt($('#recordForm'),state.sales.find(o=>Number(o.row)===Number(context.row)));
 $('#recordForm').querySelector('[data-create-pack]')?.addEventListener('click',()=>{if(kind==='order')saveOrderDraft($('#recordForm'));openModal('packaging-item',{returnTo:kind==='packaging-purchase'?'packaging-purchase':'order'})});
 if(kind==='order-multi')bindKnownClients($('#recordForm'));if(kind==='product'||kind==='product-edit')bindSizeTable($('#recordForm'));
 if(kind==='order-multi'||kind==='order-edit'){
   const preset=kind==='order-edit'?editOrderPreset(state.sales.find(o=>Number(o.row)===Number(context.row))):quotePreset||{};
   bindMultiOrderForm($('#recordForm'),state,preset,{esc,clp,amount,onConfigurePhoto:product=>{
    if(!product?.row){toast('Este producto no puede configurarse desde el pedido. Revisa el Catálogo.',true);return}
    if(!confirm('Para ofrecer fotografía impresa debes vincular un insumo y definir su precio en el Catálogo. Los cambios que aún no hayas guardado en este pedido se perderán. ¿Abrir configuración del producto?'))return;
    openModal('product-edit',{row:Number(product.row)});
   }});
   enhanceMultiOrderStepper($('#recordForm'));
  }
 if(kind==='group-size-wizard')bindSizeGroupWizard($('#recordForm'),state,esc);
 if(kind==='group-existing-size'){
  const form=$('#recordForm');
  form.elements.sourceCode.addEventListener('change',()=>{
   const p=state.products.find(p=>p.code===form.elements.sourceCode.value);
   if(!p)return;
   const m=((p.dimensions||'')+' '+p.name).match(/(\d+(?:[.,]\d+)?)\s*(cm|mm)\b/i);
   form.elements.sourceSizeCm.value=p.sizeCm||(m?Number(m[1].replace(',','.'))/(m[2].toLowerCase()==='mm'?10:1):'');
  });
 }
 if(kind==='order-pricing'){
  const order=state.sales.find(o=>o.row===Number(context.row));
  if(order)bindOrderPricingForm($('#recordForm'),order,{clp,ivaRate:state.settings?.iva||.19});
 }
 if(kind==='order'){enhanceOrderWizard($('#recordForm'),{state,quotePreset,clp,amount,esc,percentage,field,numberField,openModal,variantSelectForForm});const f=$('#recordForm');f.elements.baseCode?.addEventListener('change',()=>{variantSelectForForm(f);orderPreview()});f.querySelectorAll('select,input').forEach(el=>{el.addEventListener('change',orderPreview);el.addEventListener('input',()=>{orderPreview();saveOrderDraft(f)})});orderPreview();}
 if(kind==='quote'){
  const f=$('#recordForm');
  f.elements.baseCode?.addEventListener('change',()=>{variantSelectForForm(f);quotePreview()});
  f.querySelectorAll('select,input,textarea').forEach(el=>el.addEventListener('change',quotePreview));
  f.querySelectorAll('[name=quoteThanks],[name=quotePayment],[name=quoteNotes]').forEach(el=>el.addEventListener('input',quotePreview));
  f.elements.quotePhotoQty?.addEventListener('input',quotePreview);
  quotePreview();
  if(context.draft){
   const saved=context.draft;
   f.dataset.previewCode=saved.code;
   if(f.elements.code?.value!==saved.code){
    const product=state.products.find(x=>x.code===saved.code);
    if(product){
     f.elements.baseCode.value=product.baseCode||product.code;
     variantSelectForForm(f);
     f.elements.code.value=saved.code;
    }
   }
   f.elements.price.value=saved.price;
   f.elements.quantity.value=saved.quantity;
   for(let i=0;i<3;i++)if(f.elements['color'+(i+1)])f.elements['color'+(i+1)].value=saved.colors[i]||'';
   f.querySelector('[name=quotePhotoMode][value='+(saved.photoUnits?'yes':'no')+']').checked=true;
   f.elements.quotePhotoQty.value=saved.photoUnits||0;
   f.elements.packCode.value=saved.packCode||'';
   f.elements.packQty.value=saved.packQty||0;
   f.elements.quoteDate.value=saved.quoteDate||today();
   f.elements.quoteDelivery.value=saved.delivery||'';
   f.elements.quoteThanks.value=saved.thanksText||DEFAULT_QUOTE_THANKS;
   f.elements.quotePayment.value=saved.paymentText||DEFAULT_QUOTE_PAYMENT;
   quotePreview();
   f.dataset.quotedTotal=saved.total==null?'':String(saved.total);
  }
  $('#saveQuoteDraft')?.addEventListener('click',()=>saveOpenQuotation(f));
  $('#saveMultiQuote')?.addEventListener('click',()=>saveMultiQuote(f));
  $('#imageMultiQuote')?.addEventListener('click',()=>saveMultiQuote(f,{image:true}));
  $('#saveQuoteSent')?.addEventListener('click',()=>saveOpenQuotation(f,{status:'Enviada',close:true}));
  $('#viewAllQuotes')?.addEventListener('click',()=>closeModal());
 }
 if(kind==='purchase'){if(state.dataBackend==='postgres')bindPurchaseLines($('#recordForm'),state,{clp});$('#recordForm').elements.category.addEventListener('change',purchasePreview);bindFilamentTonePicker($('#recordForm'),state.inventory,esc);purchasePreview();}
 if(kind==='filament-color')bindFilamentTonePicker($('#recordForm'),state.inventory,esc);
 if(kind==='purchase-packaging-link'){
  const form=$('#recordForm'),purchase=state.purchases.find(x=>x.row===Number(form.dataset.row));
  const update=()=>{
   const isNew=form.elements.packagingCode.value==='__new__';
   form.elements.packagingName.closest('.field').style.display=isNew?'':'none';
   form.elements.packagingName.required=isNew;
   form.elements.packagingKind.closest('.field').hidden=!isNew;
   const count=Number(form.elements.packagingUnits.value);
   $('#linkPackUnitPreview strong').textContent=Number.isSafeInteger(count)&&count>0
    ?clp(purchase.total/count)+' por unidad':'Completa la cantidad';
  };
  form.elements.packagingCode.addEventListener('change',update);
  form.elements.packagingUnits.addEventListener('input',update);
  update();
 }
 if(['product','product-edit','variant','variant-edit'].includes(kind)){$('#recordForm').querySelectorAll('input[name^="grams"]').forEach(el=>el.addEventListener('input',()=>{const f=$('#recordForm');let sum=0;for(let i=0;i<3;i++)sum+=+f.elements['grams'+i].value||0;$('#gramsSummary strong').textContent=amount(sum)+' g'}));if(kind==='product'||kind==='product-edit'){enhanceProductEditor($('#recordForm'),{simple:kind==='product'&&!context.costPreset});bindProductImageUpload();if(kind==='product')bindProductCodeSuggestion($('#recordForm'));const updateFixedChoices=bindFixedSupplies($('#recordForm'),state.packaging?.items||[]);if(state.dataBackend==='postgres')bindProductMaterialCreator($('#recordForm'),updateFixedChoices);}}
}

function renderImagePreview(url,name='Producto'){const box=$('#imagePreview');if(!box)return;box.classList.toggle('has-image',!!url);box.innerHTML=url?`<img src="${esc(url)}" alt="${esc(name)}">`:`${icon('package')}<span>Sin imagen</span>`;}
function fileToDataURL(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(new Error('No se pudo leer la imagen.'));reader.readAsDataURL(file);});}
async function uploadCurrentProductImage(file){
 const form=$('#recordForm');
 if(!form||!file||form.dataset.imageUploading==='true')return;
 // No cambiar mayúsculas/minúsculas: los SKUs históricos deben coincidir exactamente.
 const code=String(form.elements.code?.value||'').trim();
 const isNew=form.dataset.kind==='product';
 if(!code){toast('Primero ingresa el código del producto.',true);return;}
 if(!String(file.type||'').startsWith('image/')){toast('Selecciona un archivo de imagen.',true);return;}
 if(file.size>4_500_000){toast('La imagen es demasiado pesada. Usa una menor a 4,5 MB.',true);return;}
 const stateEl=form.querySelector('#imageUploadState');
 const uploadBtn=form.querySelector('#imageUploadBtn');
 const saveBtn=form.querySelector('button[type="submit"]');
 const removeBtn=form.querySelector('#imageRemoveBtn');
 const fileInput=form.querySelector('#imageFile');
 form.dataset.imageUploading='true';
 for(const btn of [uploadBtn,saveBtn,removeBtn])if(btn)btn.disabled=true;
 if(stateEl)stateEl.textContent='Subiendo imagen… No cierres el formulario.';
 try{
  const dataUrl=await fileToDataURL(file);
  const response=await api('/api/upload-image',{method:'POST',data:{
   productCode:code,dataUrl,attachToProduct:!isNew,...(!isNew?{productRow:Number(form.dataset.row)}:{})
  }});
  // Si se cerró este editor, no tocar campos de otro producto.
  if(!form.isConnected||$('#recordForm')!==form)return;
  form.elements.imageUrl.value=response.image.imageUrl||'';
  form.elements.imagePublicId.value=response.image.imagePublicId||'';
  renderImagePreview(response.image.imageUrl,form.elements.name?.value||code);
  const attached=response.attached===true;
  if(stateEl)stateEl.textContent=isNew
   ?'Imagen cargada. Presiona Guardar producto para asociarla al nuevo producto.'
   :attached
    ?'Imagen vinculada. Presiona Actualizar producto si también modificaste otros campos.'
    :'Imagen cargada. Presiona Actualizar producto para guardar la fotografía.';
  toast(isNew?'Foto cargada. Guarda ahora el producto.':attached?'Imagen vinculada correctamente.':'Foto cargada. Actualiza el producto.');
 }catch(e){
  if(form.isConnected&&$('#recordForm')===form){
   if(stateEl)stateEl.textContent=e.message;
   toast(e.message,true);
  }
 }finally{
  delete form.dataset.imageUploading;
  for(const btn of [uploadBtn,saveBtn,removeBtn])if(btn)btn.disabled=false;
  if(fileInput)fileInput.value='';
 }
}
function bindProductImageUpload(){const uploadBtn=$('#imageUploadBtn'),removeBtn=$('#imageRemoveBtn'),fileInput=$('#imageFile'),form=$('#recordForm');if(!form)return;uploadBtn?.addEventListener('click',()=>fileInput?.click());fileInput?.addEventListener('change',()=>uploadCurrentProductImage(fileInput.files?.[0]));removeBtn?.addEventListener('click',()=>{form.elements.imageUrl.value='';form.elements.imagePublicId.value='';renderImagePreview('',form.elements.name?.value||form.elements.code?.value||'Producto');const stateEl=$('#imageUploadState');if(stateEl)stateEl.textContent='La imagen se quitará al guardar el producto.';});form.elements.name?.addEventListener('input',()=>renderImagePreview(form.elements.imageUrl.value,form.elements.name.value||form.elements.code.value||'Producto'));}

function orderPreview(){const f=$('#recordForm');if(!f)return;const p=state.products.find(x=>x.code===f.elements.code.value);if(!p)return;const qty=+f.elements.quantity.value||0;const select=f.elements;const productChanged=f.dataset.previewCode!==p.code;f.dataset.previewCode=p.code;for(let i=0;i<3;i++){const el=select['color'+(i+1)];if(el){el.parentElement.style.display=p.colors[i]?.grams>0?'':'none';if(productChanged)el.value=p.colors[i]?.color||'';el.disabled=p.variantMode==='FIJA';}}if(productChanged&&f.elements.price){f.elements.price.value=quotePreset?.code===p.code?quotePreset.unitPrice:p.price;if(quotePreset?.code===p.code){for(let j=0;j<3;j++){const e=select['color'+(j+1)];if(e&&quotePreset.colors?.[j])e.value=quotePreset.colors[j];}}}updateOrderSummary(f,{state,clp,amount,esc,percentage});}
// Vista previa de cuotas en el formulario de compra: muestra cuánto se carga cada mes.
function bindQuotaPreview(){
 const form=$('#recordForm');if(!form)return;
 const get=name=>form.elements[name]?.value;
 const refresh=()=>{
  const preview=$('#quotaPreview'),row=$('#quotaExpenseRow');if(!preview)return;
  const category=get('category'),count=Number(get('quotas'))||0;
  if(row){const show=count>=2&&['Equipo','Herramientas','Otros'].includes(category);row.hidden=!show;if(show)row.style.removeProperty('display');else row.style.setProperty('display','none','important')}
  if(count<2){preview.textContent='';return}
  try{
   const plan=installmentPlan({total:Number(get('total'))||0,surcharge:Number(get('surcharge'))||0,quotas:count,firstQuota:get('firstQuota'),date:get('date')});
   const counts=['Equipo','Herramientas','Otros'].includes(category)&&form.elements.quotaExpense?.checked;
   preview.textContent=describeInstallments(plan,clp)+' '+(['Equipo','Herramientas','Otros'].includes(category)
    ?(counts?'Cada cuota se descuenta de la ganancia de su mes.':'Se verá como obligación del mes, sin restar de la ganancia.')
    :'Se verá como obligación del mes; el costo ya está en tus productos, por eso no se resta de la ganancia.');
  }catch(e){preview.textContent=Number(get('total'))>0?e.message:'Ingresa el total pagado para ver las cuotas.'}
 };
 ['category','quotas','total','surcharge','firstQuota','date','quotaExpense'].forEach(n=>{
  form.elements[n]?.addEventListener('input',refresh);form.elements[n]?.addEventListener('change',refresh)});
 refresh();
}
// El código del producto se completa solo con el nombre, hasta que la persona lo escriba a mano.
function bindProductCodeSuggestion(form){
 const name=form?.elements.name,code=form?.elements.code;if(!name||!code||code.readOnly)return;
 let touched=code.value.trim()!=='';
 code.addEventListener('input',()=>{touched=code.value.trim()!==''});
 name.addEventListener('input',()=>{if(touched)return;code.value=productCodeFromName(name.value,(state.products||[]).map(p=>p.code))});
}
function closeModal(){activeQuoteDraftId='';if(!busy&&['order-multi','order'].includes($('#recordForm')?.dataset.kind))pendingAcceptedQuoteId='';document.body.classList.remove('modal-open');$('#modalRoot').innerHTML=''}
async function submitForm(e){e.preventDefault();const f=e.currentTarget;if(f.dataset.imageUploading==='true')return toast('Espera a que termine de subir la imagen.',true);const k=f.dataset.kind,fd=new FormData(f),val=n=>String(fd.get(n)||''),num=n=>Number(fd.get(n)||0),check=n=>fd.has(n);
 if(k==='crm-contact'){
  const data={name:val('name'),channel:val('channel'),followUpDate:val('followUpDate'),
   note:val('note'),marketingConsent:check('marketingConsent')};
  try{await mutation('/api/commercial/contacts','POST',data)}
  catch(error){toast(error.message,true);const n=$('#modalError');if(n)n.textContent=error.message}
  return;
 }
 if(k==='fleet-printer'){
  const data={id:f.dataset.code||'',name:val('name'),model:val('model'),
   status:val('status'),hours:num('hours'),note:val('note')};
  try{await mutation('/api/commercial/printers','POST',data)}
  catch(error){toast(error.message,true);const n=$('#modalError');if(n)n.textContent=error.message}
  return;
 }
 if(k==='production-observation'){
  const data={orderRow:Number(f.dataset.row),date:val('date'),
   actualHours:num('actualHours'),actualGrams:num('actualGrams'),
   failedUnits:num('failedUnits'),actualCost:val('actualCost')===''?null:num('actualCost'),
   note:val('note'),requestKey:f.dataset.requestKey};
  try{await mutation('/api/production/observations','POST',data)}
  catch(error){toast(error.message,true);const node=$('#modalError');if(node)node.textContent=error.message}
  return;
 }
 if(k==='cfo-operation'){
  try{
   const data=Object.fromEntries(new FormData(f));
   if(f.dataset.code)data.id=f.dataset.code;
   await recordCfoOperation(data);
   closeModal();toast('Observación guardada sin modificar el stock ni los pedidos.');render();
  }catch(error){toast(error.message,true)}
  return;
 }
 if(k==='quote'){await calculateQuote(f);return;}
 if(k==='order-edit'){
  try{
   const order=state.sales.find(o=>Number(o.row)===Number(f.dataset.row));
   if(!order)throw new Error('Pedido no encontrado.');
   const payload=serializeMultiOrderForm(f,state);
   if(order.status==='Impreso'&&!confirm('Este pedido figura como Impreso. ¿Confirmas que los nuevos productos, colores y cantidades representan lo realmente fabricado? El sistema actualizará el consumo de filamento y los costos estimados; conservará los pagos registrados.'))return;
   // Cambiar la composición no implica cambiar avance, fecha ni boleta.
   Object.assign(payload,{
    expectedVersion:Number(order.contentsVersion)||0,expectedGross:Number(order.gross),
    expectedPaid:Number(order.paidAmount),expectedStatus:order.status
   });
   const saved=await mutation('/api/items/orders/'+Number(f.dataset.row)+'/contents','PATCH',payload);
   if(saved)toast('Se actualizó el pedido original sin cambiar los pagos recibidos.');
  }catch(error){toast(error.message,true);const n=$('#modalError');if(n)n.textContent=error.message}
  return;
 }
 if(k==='order-multi'){
  try{
   const payload=serializeMultiOrderForm(f,state);
   const sendReceipt=f.elements.sendReceipt?.checked===true;
   const r=await mutation('/api/items','POST',{kind:'orders',data:payload});
   if(r){clearOrderDraft();quotePreset=null;await finishAcceptedQuote(r.record?.row);if(sendReceipt&&r.record?.row)openModal('receipt',{row:Number(r.record.row)});}
  }catch(error){toast(error.message,true)}
  return;
 }
 if(k==='group-size-wizard'){
  try{const payload=readSizeGroupWizard(f);await mutation('/api/catalog/group-sizes','POST',payload)}
  catch(error){toast(error.message,true);const x=$('#modalError');if(x)x.textContent=error.message}
  return;
 }
 if(k==='order-pricing'){
  try{
   const order=state.sales.find(x=>x.row===Number(f.dataset.row));
   if(!order)throw new Error('Pedido no encontrado.');
   const payload=serializeOrderPricingForm(f,order);
   await mutation('/api/items/orders/'+Number(f.dataset.row)+'/pricing','PATCH',payload);
  }catch(error){toast(error.message,true)}
  return;
 }
 if(k==='product'||k==='product-edit'){
  try{readFixedSupplies(f)}
  catch(error){toast(error.message,true);const node=$('#modalError');if(node)node.textContent=error.message;return}
 }
 const data={};let path='/api/items',method='POST';
 if(k==='order-note'){path='/api/items/orders/'+Number(f.dataset.row);method='PATCH';Object.assign(data,{detail:val('detail')});}
 else if(k==='purchase-packaging-link'){path='/api/packaging/link-purchase';Object.assign(data,{purchaseRow:Number(f.dataset.row),code:val('packagingCode'),name:val('packagingName'),kind:val('packagingKind'),units:num('packagingUnits')});}
 else if(k==='packaging-item'){path='/api/packaging/items';Object.assign(data,{kind:val('kind'),name:val('name'),initial:num('initial'),initialUnitCost:num('initialUnitCost'),minimum:num('minimum')});}
 else if(k==='packaging-purchase'){path='/api/packaging/purchases';Object.assign(data,{code:val('code'),date:val('date'),supplier:val('supplier'),quantity:num('quantity'),total:num('total'),received:check('received'),note:val('note')});}
 else if(k==='packaging-order'){path='/api/packaging/orders/'+f.dataset.row;method='PATCH';Object.assign(data,{lines:[0,1,2].map(i=>({code:val('packCode'+i),quantity:num('packQty'+i)}))});}
 else if(k==='group-existing-size'){path='/api/catalog/group-size';Object.assign(data,{baseCode:val('baseCode'),sourceCode:val('sourceCode'),groupName:val('groupName'),baseSizeCm:num('baseSizeCm'),sourceSizeCm:num('sourceSizeCm')});}
 else if(k==='variant'||k==='variant-edit'){path=k==='variant'?'/api/variants':'/api/variants/'+encodeURIComponent(f.dataset.code);method=k==='variant'?'POST':'PATCH';Object.assign(data,{baseCode:val('baseCode'),label:val('label'),mode:val('mode'),active:val('active')==='true',price:num('price'),hours:num('hours'),colors:[0,1,2].map(i=>({color:val('color'+i),grams:num('grams'+i)})),...(f.elements.sizeCm?{sizeCm:num('sizeCm'),dimensions:val('dimensions')}:{} )});}
 else if(k==='product'||k==='product-edit')Object.assign(data,{...(state.dataBackend==='postgres'?{allowedColors:fd.getAll('allowedColors')}:{}),code:val('code'),name:val('name'),dimensions:val('dimensions'),...(f.elements.sizeCm?{sizeCm:num('sizeCm')}:{}),price:num('price'),hours:num('hours'),...(state.dataBackend==='postgres'?{}:{magnets:state.products.find(x=>Number(x.row)===Number(f.dataset.row))?.magnets||0}),extras:num('extras'),defaultPackaging:{code:val('packCode'),quantityPerUnit:num('packQty')},fixedSupplies:readFixedSupplies(f),optionalSupply:{code:val('optionalSupplyCode'),label:val('optionalSupplyLabel'),unitsPerSelection:num('optionalSupplyQty'),pricePerSelection:num('optionalSupplyPrice')},...(state.dataBackend==='postgres'?{nameRelief:readNameRelief(f)}:{}),personalizationFields:[0,1,2].map(i=>({label:val('customLabel'+i),type:val('customType'+i)||'text',placeholder:val('customPlaceholder'+i),required:check('customRequired'+i)})).filter(x=>x.label.trim()),imageUrl:val('imageUrl'),imagePublicId:val('imagePublicId'),colors:[0,1,2].map(i=>({color:val('color'+i),grams:num('grams'+i)}))});
 else if(k==='order'){Object.assign(data,{code:val('code'),client:val('client'),date:val('date'),quantity:num('quantity'),price:num('price'),detail:val('detail'),boleta:val('boleta'),payment:val('payment'),status:val('status'),phone:val('phone'),delivery:val('delivery'),colors:[val('color1'),val('color2'),val('color3')],packaging:val('packCode')&&num('packQty')?[{code:val('packCode'),quantity:num('packQty')}]:[]});quotePreset=null;}
 else if(k==='filament-color'){path='/api/filaments/'+encodeURIComponent(val('color'));method='PATCH';Object.assign(data,{newName:val('newName'),colorHex:val('colorHex'),tonePalette:val('tonePalette'),finish:val('finish')});}
 else if(k==='purchase')Object.assign(data,{...(state.dataBackend==='postgres'&&val('category')==='Filamento'?{colorHex:val('colorHex'),tonePalette:val('tonePalette'),finish:val('finish')}:{}),category:val('category'),color:val('color'),supplier:val('supplier'),date:val('date'),description:val('description'),rolls:num('rolls'),gramsPerRoll:num('gramsPerRoll'),total:num('total'),boleta:val('boleta'),received:check('received'),quotas:num('quotas'),firstQuota:val('firstQuota'),surcharge:num('surcharge'),quotaExpense:check('quotaExpense')});
 else if(k==='waste')Object.assign(data,{date:val('date'),color:val('color'),reason:val('reason'),grams:num('grams'),notes:val('notes')});
 else if(k==='goal'){path='/api/settings';method='PATCH';Object.assign(data,{machine:val('machine'),price:num('price'),initialSaved:num('initialSaved'),percent:num('percent')/100,estimatedMonthlySales:num('estimatedMonthlySales')});}
 else if(k==='month'){path='/api/settings';method='PATCH';Object.assign(data,{monthIndex,expenses:num('expenses'),...(state.features?.extraStorage?{}:{saved:num('saved')})});}
 else if(k==='quotas'){path=`/api/items/purchases/${f.dataset.row}`;method='PATCH';Object.assign(data,{paidQuotas:num('paidQuotas')});}
 else if(k==='payment'){path='/api/extras/entry';Object.assign(data,{type:'payment',orderRow:Number(f.dataset.row),amount:num('amount'),date:val('date'),note:val('note')});}
 else if(k==='saving'){path='/api/extras/entry';Object.assign(data,{type:'saving',kind:val('kind'),amount:num('amount'),date:val('date'),note:val('note')});}
 else if(k==='expense'){path='/api/extras/entry';const fixedId=f.elements.recurringId?.value;Object.assign(data,fixedId?{type:'recurring-register',id:fixedId,amount:num('amount'),date:val('date')}:{type:'expense',amount:num('amount'),date:val('date'),note:val('note'),category:val('category'),recurring:check('recurring')});}
 else if(k==='threshold'){path='/api/extras/entry';Object.assign(data,{type:'threshold',color:val('color'),grams:num('grams')});}
 else if(k==='order-meta'){path='/api/extras/entry';Object.assign(data,{type:'order',orderRow:Number(f.dataset.row),phone:val('phone'),delivery:val('delivery')});}
 if(k==='product-edit'){path=`/api/items/products/${f.dataset.row}`;method='PATCH';}
 if(k==='purchase'&&state.dataBackend==='postgres'&&val('category')==='Filamento'){const extra=readPurchaseLines(f);if(extra.length){path='/api/purchases/batch';for(const key of Object.keys(data))delete data[key];Object.assign(data,{supplier:val('supplier'),date:val('date'),description:val('description'),boleta:val('boleta'),received:check('received'),quotas:num('quotas'),firstQuota:val('firstQuota'),surcharge:num('surcharge'),quotaExpense:check('quotaExpense'),lines:[{color:val('color'),rolls:num('rolls'),gramsPerRoll:num('gramsPerRoll'),total:num('total'),colorHex:val('colorHex'),tonePalette:val('tonePalette'),finish:val('finish')},...extra.map(l=>({color:l.color,rolls:Number(l.rolls),gramsPerRoll:Number(l.gramsPerRoll),total:Number(l.total)}))]})}}
 const sizeRows=(k==='product'||k==='product-edit')?readSizeRows(f):[];
 const result=await mutation(path,method,path==='/api/items'?{kind:k==='order'?'orders':k==='product'?'products':k==='purchase'?'purchases':'waste',data}:data);
 if(result&&sizeRows.length){
  const baseSize=f.elements.sizeCm?.value||f.elements.baseSizeCm?.value;
  const saved=await mutation('/api/catalog/sizes','POST',{baseCode:state.products.find(x=>Number(x.row)===Number(f.dataset.row))?.code||val('code'),baseSizeCm:baseSize,groupName:cleanGroupName(val('name')),rows:sizeRows});
  if(!saved)toast('El producto se guardó, pero los tamaños no se pudieron guardar. Ábrelo de nuevo y revisa las medidas.',true);
 }
 if(result&&k==='order'){const sendReceipt=f.elements.sendReceipt?.checked===true;clearOrderDraft();await finishAcceptedQuote(result.record?.row);if(sendReceipt&&result.record?.row)openModal('receipt',{row:Number(result.record.row)})}
 if(result&&k==='packaging-item'&&f.dataset.returnTo==='order')openModal('order');
 if(result&&k==='packaging-item'&&f.dataset.returnTo==='packaging-purchase')openModal('packaging-purchase');
}

function readPrintHours(){try{return Number(localStorage.getItem('pive_hpd'))||10}catch{return 10}}
function monthKeyFromReport(label){const m=(state.months||[]).find(x=>x.key===label);if(!m)return '';if(/^\d{4}-\d{2}$/.test(m.monthId||''))return m.monthId;const i=Number.isInteger(m.index)?m.index:state.months.indexOf(m);return new Date(Date.UTC(2026,10+i,1)).toISOString().slice(0,7)}
function showQuick(){const root=$('#quickRoot');if(!root)return;root.innerHTML=`<div class="quick-backdrop" id="quickBackdrop"><div class="quick-sheet" role="dialog" aria-modal="true" aria-label="Acciones rápidas"><div class="quick-handle"></div><h2>¿Qué quieres hacer?</h2><div class="quick-items">${[
 ['Nuevo pedido','new-order','shopping'],['Cotizar','quote','calculator'],['Registrar compra','new-purchase','package'],['Insumos y empaques','goto-empaques','gift'],['Impresión fallida','new-waste','alert'],['Registrar gasto','expense','wallet'],['Apartar ahorro','saving-deposit','target'],['Ir a Compras','goto-compras','wallet'],['Configuración','goto-configuracion','settings']
 ].map(([label,act,ico])=>`<button data-act="${act}">${icon(ico)} <span>${label}</span>${icon('chevron')}</button>`).join('')}</div><button class="button quick-cancel" id="quickCancel">Cerrar</button></div></div>`;
 root.querySelector('#quickBackdrop').addEventListener('click',e=>{if(e.target.id==='quickBackdrop')hideQuick()});
 root.querySelector('#quickCancel').addEventListener('click',hideQuick);
 root.querySelectorAll('[data-act]').forEach(el=>el.addEventListener('click',()=>{hideQuick();action(el.dataset.act)}));
 document.body.classList.add('quick-open');}
function hideQuick(){const root=$('#quickRoot');if(root)root.innerHTML='';document.body.classList.remove('quick-open');$('#mobileMoreBtn')?.setAttribute('aria-expanded','false')}
async function activateExtras(){if(state.features?.extraStorage){toast('Ya está activado.');return}if(!confirm('Esto creará una pestaña privada y oculta «PiVe App» y conectará gastos y ahorro mensuales existentes al registro. Se conservarán los valores anteriores. ¿Continuar?'))return;
 await mutation('/api/extras/setup','POST',{});}
function exportBackup(){if(!state)return;const safe={exportedAt:new Date().toISOString(),app:'ImpresionArt3D · PiVe',data:state};const file=new Blob([JSON.stringify(safe,null,2)],{type:'application/json'});const href=URL.createObjectURL(file),a=document.createElement('a');a.href=href;a.download='PiVe_respaldo_'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),2000);toast('Respaldo descargado. Guárdalo de forma privada.')}
async function logoutApp(){if(!confirm('¿Cerrar sesión en ImpresionArt3D?'))return;try{await api('/api/logout',{method:'POST'})}catch{}location.reload()}
function purchasePreview(){const f=$('#recordForm');if(!f)return;const filament=f.elements.category?.value==='Filamento';['color','gramsPerRoll'].forEach(name=>{const el=f.elements[name];if(el){el.parentElement.style.display=filament?'':'none';el.required=filament;}});const section=f.querySelector('.filament-tone-editor');if(section)section.hidden=!filament;const picker=f.elements.colorHex;if(picker)picker.disabled=!filament;}
function quotePreview(){
 const form=$('#recordForm');if(!form||form.dataset.kind!=='quote')return;
 const product=state.products.find(x=>x.code===form.elements.code.value);if(!product)return;
 const changed=form.dataset.previewCode!==product.code;form.dataset.previewCode=product.code;
 if(changed)form.elements.price.value=product.price||0;
 for(let i=0;i<3;i++){
  const el=form.elements['color'+(i+1)];
  if(!el)continue;
  el.parentElement.style.display=product.colors[i]?.grams>0?'':'none';
  if(changed)el.value=product.colors[i]?.color||'';
  el.disabled=product.variantMode==='FIJA';
 }
 const extra=optionalSupplyFor(product,state.products);
 const box=$('#quotePhotoBox');if(box)box.hidden=!extra;
 if(changed){
  form.querySelector('[name=quotePhotoMode][value=no]').checked=true;
  form.elements.quotePhotoQty.value='0';
 }
 const yes=!!extra&&form.querySelector('[name=quotePhotoMode]:checked')?.value==='yes';
 const detail=$('#quotePhotoExtra');if(detail)detail.hidden=!yes;
 const max=Math.max(1,Number(form.elements.quantity?.value)||1),count=form.elements.quotePhotoQty;
 count.max=String(max);
 if(!yes)count.value='0';
 else if(!Number(count.value)||Number(count.value)<1)count.value='1';
 else if(Number(count.value)>max)count.value=String(max);
 const summary=$('#quotePhotoAmount');
 if(summary)summary.textContent=count.value+' con foto · adicional '+clp(Number(count.value)*Number(extra?.pricePerSelection||0));
 const help=$('#quotePhotoHint');
 if(help)help.textContent=yes?'Se descontará el insumo correspondiente al registrar el pedido.':'Sin fotografía impresa: adicional $0 y sin consumo de papel.';
 const target=$('#quoteResult');
 if(target?.dataset.generated==='yes'){
  form.dataset.quotedTotal='';
  target.dataset.generated='';
  target.innerHTML='<p>Cambiaste los detalles. Vuelve a calcular para actualizar la cotización y su imagen.</p>';
 }
}
async function calculateQuote(form){
 const fd=new FormData(form),val=k=>String(fd.get(k)||''),num=k=>Number(fd.get(k)||0);
 const target=$('#quoteResult');target.dataset.generated='';
 target.innerHTML='<p>Calculando valores y preparando imagen…</p>';
 try{
  const product=state.products.find(p=>p.code===val('code'));
  const extra=optionalSupplyFor(product,state.products);
  const withPhoto=!!extra&&val('quotePhotoMode')==='yes';
  const photoUnits=withPhoto?num('quotePhotoQty'):0;
  if(!Number.isSafeInteger(photoUnits)||photoUnits<0||photoUnits>num('quantity')||(withPhoto&&photoUnits<1))
   throw new Error('Si seleccionas Con foto, indica entre 1 y el total de unidades.');
  const q=await api('/api/quote',{method:'POST',data:{
   code:val('code'),quantity:num('quantity'),price:num('price'),
   boleta:val('boleta'),hoursPerDay:num('hoursPerDay'),
   targetMargin:num('targetMarginPct')/100,
   colors:[val('color1'),val('color2'),val('color3')],
   packaging:val('packCode')&&num('packQty')?[{code:val('packCode'),quantity:num('packQty')}]:[]
  }});
  lastQuote=q;
  try{localStorage.setItem('pive_hpd',String(q.hoursPerDay))}catch{}
  const colors=[val('color1'),val('color2'),val('color3')].filter((name,i)=>Number(product.colors?.[i]?.grams)>0&&name);
  const paper=state.packaging?.items?.find(x=>x.code===extra?.code);
  const usedPaper=photoUnits*Number(extra?.unitsPerSelection||0);
  const missingPaper=!!photoUnits&&(!paper||paper.active===false||usedPaper>Number(paper.available??0));
  const data=quotationData({
   quote:q,customer:val('quoteClient'),phone:val('quotePhone'),colors,
   photoUnits,photoLabel:extra?.label||'Fotografía impresa',
   photoUnitPrice:Number(extra?.pricePerSelection||0),notes:val('quoteNotes'),
   date:val('quoteDate')||today(),
   delivery:val('quoteDelivery')||q.work?.estimatedDelivery||'',deliveryManual:!!val('quoteDelivery'),
   thanksText:val('quoteThanks'),paymentText:val('quotePayment')
  });
  const clientPrice=clp(data.total);
  const requestedDelivery=val('quoteDelivery')||q.work?.estimatedDelivery||'';
  form.dataset.quotedTotal=String(data.total);
  // Guardado automático al calcular; no genera ventas ni reserva materiales.
  try{
   const saved=await saveQuoteDraftFromValues(quoteValuesFromForm(form,data.total));
   activeQuoteDraftId=saved.id;
  }catch(error){toast('No se pudo guardar el borrador: '+error.message,true)}
  const imgSrc='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(quoteSvg(data));
  const materials=q.materials.map(x=>`<div class="quote-line">${dot(x.color)} ${esc(x.color)} · ${amount(x.grams)} g <strong>${clp(x.cost)}</strong>${x.missing>0?`<small class="neg">Faltan ${amount(x.missing)} g</small>`:''}</div>`).join('');
  target.dataset.generated='yes';
  target.innerHTML=`<div class="quote-top warm-quote-total"><small>Total a cobrar al cliente · CLP</small><strong>${clientPrice}</strong>
    <span>${esc(q.product.name)} · ${q.quantity} unidad(es)${photoUnits?' · '+photoUnits+' con fotografía':''}</span></div>
   <details class="quote-finance-details"><summary>Ver cálculo interno y disponibilidad</summary>
    <div class="quote-lines">
     ${q.pricing?`<div class="quote-price-guidance"><strong>Equilibrio: ${clp(q.pricing.breakEvenUnit)} por unidad</strong>
       <strong>Precio sugerido: ${clp(q.pricing.recommendedUnit)} por unidad</strong>
       <button class="button small" type="button" id="useGuidePrice">Usar precio sugerido</button></div>`:''}
     ${materials}
     <div class="quote-line">Venta base <strong>${clp(q.gross)}</strong></div>
     <div class="quote-line">Fotografía impresa (${photoUnits}) <strong>${clp(data.surcharge)}</strong></div>
     ${photoUnits?`<div class="quote-line">Papel fotográfico estimado <strong>${amount(usedPaper)} unidades</strong></div>`:''}
     <div class="quote-line">Costo de producción base <strong>${clp(q.cost)}</strong></div>
     <div class="quote-line">Ganancia estimada de la venta base <strong>${clp(q.profit)}</strong></div>
    </div></details>
   ${missingPaper?'<p class="helper-warning">Falta papel fotográfico disponible para la cantidad indicada. Confirma antes de aceptar el pedido.</p>':''}
   ${q.materials.some(x=>x.missing>0)?'<p class="helper-warning">Falta filamento para completar esta cotización.</p>':''}
   <div class="quote-delivery">${icon('calendar')}<div><strong>${val('quoteDelivery')?'Fecha de entrega propuesta':'Entrega orientativa'}: ${esc(dateDisplay(requestedDelivery))}</strong><small>La fecha se puede ajustar desde el formulario antes de descargar la imagen.</small></div></div>
   <div class="quote-image-panel"><h3>Así la recibirá el cliente</h3>
     <p>Incluye los datos del cliente, el detalle y el total, pero nunca tus costos internos.</p>
     <img src="${imgSrc}" alt="Vista previa de cotización ImpresionArt3D" id="quoteCardPreview" class="quote-share-image" loading="lazy">
   </div>
   <div class="quote-buttons quote-share-actions">
    <button type="button" class="button light" id="previewQuoteImage">Ver imagen completa</button>
    <button type="button" class="button light" id="editQuoteImage">Editar imagen</button>
    <button type="button" class="button primary" id="downloadQuoteImage" disabled aria-busy="true">Preparando PNG…</button>
    <button type="button" class="button primary" id="shareQuoteImage" disabled>Preparando imagen…</button>
    <button type="button" class="button light" id="copyQuote">Copiar texto</button>
    <button type="button" class="button" id="quoteOrder">Aceptar y crear pedido</button>
   </div><p id="quoteImageStatus" class="subtle-note" role="status">Preparando tu imagen PNG para descargar y compartir…</p><p class="subtle-note">La cotización es referencial y no reserva stock hasta guardar el pedido.</p>`;
  $('#useGuidePrice')?.addEventListener('click',()=>{form.elements.price.value=q.pricing.recommendedUnit;calculateQuote(form)});
  $('#editQuoteImage')?.addEventListener('click',()=>{
   const section=$('#quoteFooterEditor');section?.scrollIntoView({behavior:'smooth',block:'center'});
   form.elements.quoteThanks?.focus({preventScroll:true});
  });
  $('#previewQuoteImage')?.addEventListener('click',()=>{
   const image=$('#quoteCardPreview');if(!image)return;
   image.classList.toggle('quote-preview-expanded');
   image.scrollIntoView({behavior:'smooth',block:'center'});
  });
  const message='Hola '+data.customer+', te compartimos la cotización de ImpresionArt3D. '+data.product+' · '+data.quantity+' unidad(es). Total: '+clientPrice+'. Sujeto a confirmación de disponibilidad.';
  $('#copyQuote')?.addEventListener('click',async()=>{
   try{await navigator.clipboard.writeText(message);toast('Resumen copiado para WhatsApp')}
   catch{toast('No se pudo copiar el texto automáticamente.',true)}
  });
  // Preparar PNG al calcular la cotización, antes de pulsar botones.
  // Compartir archivos y activar descargas necesitan una interacción directa,
  // sin esperas de canvas ni conversiones asíncronas dentro del clic.
  let pngReady=null;
  const downloadButton=$('#downloadQuoteImage');
  const shareButton=$('#shareQuoteImage');
  const status=$('#quoteImageStatus');
  const prepareImage=async()=>{
   try{
    status.textContent='Preparando imagen PNG…';
    const blob=await quotePngBlob(data);
    // Si se recalculó la cotización durante la conversión, ya no existe
    // este resultado y no se deben activar botones de una cotización vieja.
    if(!target.isConnected||target.dataset.generated!=='yes'||downloadButton!==document.getElementById('downloadQuoteImage'))return;
    pngReady=blob;
    downloadButton.disabled=false;
    downloadButton.removeAttribute('aria-busy');
    downloadButton.textContent='Descargar imagen PNG';
    shareButton.disabled=false;
    shareButton.textContent='Enviar por WhatsApp';
    status.textContent='Imagen lista para descargar o enviar al cliente.';
   }catch(error){
    if(!target.isConnected||downloadButton!==document.getElementById('downloadQuoteImage'))return;
    status.textContent='No se pudo preparar el PNG: '+error.message;
    status.classList.add('neg');
    downloadButton.disabled=false;
    downloadButton.removeAttribute('aria-busy');
    downloadButton.textContent='Reintentar PNG';
    shareButton.disabled=true;
   }
  };
  downloadButton?.addEventListener('click',()=>{
   if(!pngReady){downloadButton.disabled=true;downloadButton.textContent='Preparando PNG…';prepareImage();return}
   try{downloadPreparedQuotePng(data,pngReady);toast('Cotización PNG descargada')}
   catch(error){toast('No se pudo descargar: '+error.message,true)}
  });
  const whatsappUrl='https://wa.me/'+String(data.phone||'').replace(/\D/g,'')+'?text='+encodeURIComponent(message);
  shareButton?.addEventListener('click',()=>{
   if(!pngReady){toast('La imagen aún no está lista.',true);return}
   try{
    const sharing=sharePreparedQuotePng(data,pngReady);
    if(sharing){
     sharing.then(()=>toast('Imagen compartida')).catch(error=>{
      if(error?.name!=='AbortError')toast('No se pudo compartir: '+error.message,true);
     });
     return;
    }
    // WhatsApp Web no permite adjuntar imágenes a través de enlaces.
    // Descargar y abrir el chat desde el mismo clic: el usuario adjunta PNG.
    downloadPreparedQuotePng(data,pngReady);
    const opened=window.open(whatsappUrl,'_blank','noopener,noreferrer');
    status.textContent='PNG descargado. Adjunta esa imagen en WhatsApp para enviarla al cliente.';
    toast(opened===null?'Descargamos la imagen. Abre WhatsApp y adjunta el PNG.':'WhatsApp abierto. Adjunta el PNG descargado.');
   }catch(error){toast('No se pudo preparar WhatsApp: '+error.message,true)}
  });
  prepareImage();
  $('#quoteOrder')?.addEventListener('click',async()=>{
   const draft=await saveOpenQuotation(form);
   if(draft)startOrderFromQuote(draft);
  });
 }catch(error){target.innerHTML=`<div class="alert-panel">${icon('alert')} ${esc(error.message)}</div>`}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
init();
