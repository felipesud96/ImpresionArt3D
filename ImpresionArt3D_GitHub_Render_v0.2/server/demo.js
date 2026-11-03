export function makeDemoStore(){
// Datos exclusivamente FICTICIOS. No incluyen la planilla ni datos personales.
const products=[
  {row:6,code:'DEMO-001',name:'Templo decorativo 10 cm',dimensions:'10 × 9 × 10 cm',colors:[{color:'Blanco',grams:15},{color:'Dorado',grams:4}],grams:19,hours:2,magnets:0,extras:0,filamentCost:295,unitCost:350,price:4500,profit:4150,margin:.92,review:'OK'},
  {row:7,code:'DEMO-002',name:'Esfera navideña personalizada',dimensions:'9 cm',colors:[{color:'Rojo',grams:12},{color:'Blanco',grams:6}],grams:18,hours:1.5,magnets:0,extras:120,filamentCost:255,unitCost:410,price:6500,profit:6090,margin:.94,review:'OK'},
  {row:8,code:'DEMO-003',name:'Llavero de tres colores',dimensions:'5 cm',colors:[{color:'Negro',grams:6},{color:'Amarillo',grams:3},{color:'Blanco',grams:2}],grams:11,hours:1,magnets:0,extras:0,filamentCost:165,unitCost:192,price:2500,profit:2308,margin:.92,review:'OK'},
  {row:9,code:'DEMO-004',name:'Figura decorativa',dimensions:'18 cm',colors:[{color:'Azul',grams:42}],grams:42,hours:5.5,magnets:0,extras:80,filamentCost:630,unitCost:856,price:10000,profit:9144,margin:.91,review:'OK'}
];
const inventory=[
  {row:3,color:'Negro',initial:600,purchases:0,reserved:0,printed:0,waste:0,physical:600,available:600,status:'OK',toBuy:0,costPerGram:15},
  {row:4,color:'Amarillo',initial:720,purchases:0,reserved:0,printed:0,waste:0,physical:720,available:720,status:'OK',toBuy:0,costPerGram:15},
  {row:5,color:'Azul',initial:920,purchases:0,reserved:0,printed:0,waste:0,physical:920,available:920,status:'OK',toBuy:0,costPerGram:15},
  {row:6,color:'Blanco',initial:1500,purchases:0,reserved:0,printed:0,waste:0,physical:1500,available:1500,status:'OK',toBuy:0,costPerGram:15},
  {row:7,color:'Rojo',initial:0,purchases:1000,reserved:0,printed:0,waste:0,physical:1000,available:1000,status:'OK',toBuy:0,costPerGram:12.29},
  {row:8,color:'Dorado',initial:0,purchases:500,reserved:0,printed:0,waste:0,physical:500,available:500,status:'OK',toBuy:0,costPerGram:18.5}
];
const sales=[
 {row:6,date:'02/11/2026',client:'Cliente de ejemplo',code:'DEMO-001',product:'Templo decorativo 10 cm',detail:'Regalo',quantity:2,price:4500,gross:9000,boleta:'No',iva:0,net:9000,unitCost:350,cost:700,profit:8300,margin:.92,payment:'Pagado',status:'Entregado',colors:[{color:'Blanco',grams:30},{color:'Dorado',grams:8}],totalGrams:38,stockAlert:'OK',tithe:830,titheDone:false,tithePending:830},
 {row:7,date:'03/11/2026',client:'Pedido de demostración',code:'DEMO-002',product:'Esfera navideña personalizada',detail:'Con nombre',quantity:3,price:6500,gross:19500,boleta:'Sí',iva:3113,net:16387,unitCost:410,cost:1230,profit:15157,margin:.92,payment:'Pendiente',status:'Por hacer',colors:[{color:'Rojo',grams:36},{color:'Blanco',grams:18}],totalGrams:54,stockAlert:'OK',tithe:1516,titheDone:false,tithePending:0},
 {row:8,date:'03/11/2026',client:'Cliente de muestra',code:'DEMO-003',product:'Llavero de tres colores',detail:'',quantity:4,price:2500,gross:10000,boleta:'No',iva:0,net:10000,unitCost:192,cost:768,profit:9232,margin:.92,payment:'Pagado',status:'Imprimiendo',colors:[{color:'Negro',grams:24},{color:'Amarillo',grams:12},{color:'Blanco',grams:8}],totalGrams:44,stockAlert:'OK',tithe:923,titheDone:false,tithePending:923}
];
const purchases=[
 {row:6,date:'02/11/2026',supplier:'Proveedor de muestra',description:'Filamento Rojo PLA',category:'Filamento',color:'Rojo',received:true,rolls:1,gramsPerRoll:1000,grams:1000,total:12290,pricePerGram:12.29,boleta:'Sí',quotas:3,firstQuota:'30/11/2026',surcharge:0,paidQuotas:0,quotaBalance:12290},
 {row:7,date:'02/11/2026',supplier:'Proveedor de muestra',description:'Filamento Dorado PLA',category:'Filamento',color:'Dorado',received:true,rolls:1,gramsPerRoll:500,grams:500,total:9250,pricePerGram:18.50,boleta:'No',quotas:0,firstQuota:'',surcharge:0,paidQuotas:0,quotaBalance:0}
];
const wasteLogs=[{row:7,date:'02/11/2026',color:'Blanco',reason:'Prueba',grams:12,notes:'Calibración de muestra',cost:180}];
const months=Array.from({length:12},(_,index)=>({key:['nov 2026','dic 2026','ene 2027','feb 2027','mar 2027','abr 2027','may 2027','jun 2027','jul 2027','ago 2027','sept 2027','oct 2027'][index],index,sales:index===0?38500:0,vat:index===0?3113:0,production:index===0?2698:0,expenses:0,waste:index===0?180:0,profit:index===0?32509:0,tithe:index===0?3251:0,afterTithe:index===0?29258:0,suggestedSavings:index===0?1900:0,saved:0,liabilities:index<3?7180:0,profitability:index===0?.85:0,minUnits:index<3?2:0,minSales:index<3?9000:0}));
const goal={percent:.1,machine:'Nueva impresora 3D',price:450000,initialSaved:65000,actualSaved:65000,left:385000,estimatedMonthlySales:180000,monthlySavings:18000,monthsLeft:22,eta:'sept 2028',progress:.144,status:'AHORRANDO'};
const state={products,sales,purchases,inventory,wasteLogs,months,goal,settings:{tithePercent:.1,iva:.19}};
const clone=x=>structuredClone(x);
function recalculation(){
 for(const i of state.inventory){
  i.reserved=0;i.printed=0;i.waste=0;
  i.purchases=state.purchases.filter(p=>p.received&&p.category==='Filamento'&&p.color===i.color).reduce((a,p)=>a+p.grams,0);
  for(const o of state.sales){if(o.status==='Cancelado')continue;const v=o.colors.find(c=>c.color===i.color)?.grams||0;if(['Por hacer','Imprimiendo'].includes(o.status))i.reserved+=v;else if(['Impreso','Por entregar','Entregado'].includes(o.status))i.printed+=v;}
  for(const w of state.wasteLogs)if(w.color===i.color)i.waste+=w.grams;
  i.physical=i.initial+i.purchases-i.printed-i.waste;i.available=i.physical-i.reserved;i.toBuy=Math.max(0,-i.available);
  i.status=i.available<0?'COMPRAR':i.available<200?'STOCK BAJO':'OK';
 }
 state.months[0].saved=state.months[0].saved||0;
 state.goal.actualSaved=state.goal.initialSaved+state.months.reduce((a,m)=>a+m.saved,0);
 state.goal.left=Math.max(0,state.goal.price-state.goal.actualSaved);
 state.goal.progress=state.goal.price?Math.min(1,state.goal.actualSaved/state.goal.price):0;
 state.goal.monthlySavings=state.goal.estimatedMonthlySales*state.goal.percent;
 state.goal.monthsLeft=state.goal.monthlySavings?Math.ceil(state.goal.left/state.goal.monthlySavings):'Sin proyección';
 state.months[0].suggestedSavings=state.sales.filter(o=>o.payment==='Pagado'&&o.status!=='Cancelado').reduce((a,o)=>a+o.gross,0)*state.goal.percent;
 state.months[0].sales=state.sales.filter(o=>o.status!=='Cancelado').reduce((a,o)=>a+o.gross,0);
 state.months[0].production=state.sales.filter(o=>o.status!=='Cancelado').reduce((a,o)=>a+o.cost,0);
 state.months[0].vat=state.sales.filter(o=>o.status!=='Cancelado').reduce((a,o)=>a+o.iva,0);
 state.months[0].waste=state.wasteLogs.reduce((a,o)=>a+o.cost,0);
 state.months[0].profit=state.months[0].sales-state.months[0].production-state.months[0].vat-state.months[0].waste-state.months[0].expenses;
 state.months[0].tithe=Math.round(Math.max(0,state.months[0].profit)*.1);
 state.months[0].afterTithe=state.months[0].profit-state.months[0].tithe;
 state.months[0].profitability=(state.months[0].sales-state.months[0].vat)>0?state.months[0].profit/(state.months[0].sales-state.months[0].vat):0;
}
recalculation();
const demoState=()=>({...clone(state),mode:'demo'});
function demoCreate(kind,payload){
 let entry=clone(payload);
 if(kind==='products'){
  entry={...entry,row:Math.max(5,...state.products.map(o=>o.row))+1,grams:entry.colors.reduce((a,c)=>a+c.grams,0),unitCost:entry.colors.reduce((a,c)=>a+c.grams*(state.inventory.find(i=>i.color===c.color)?.costPerGram||15),0)+entry.hours*26.52+entry.extras,review:'OK'};
  entry.profit=entry.price-entry.unitCost;entry.margin=entry.price?entry.profit/entry.price:0;state.products.push(entry);
 }else if(kind==='orders'){
  const p=state.products.find(x=>x.code===entry.code);if(!p)throw Object.assign(new Error('Producto no encontrado.'),{status:400});
  const quantity=entry.quantity;
  entry={...entry,row:Math.max(5,...state.sales.map(o=>o.row))+1,product:p.name,colors:p.colors.map((c,i)=>({color:entry.colors[i]||c.color,grams:c.grams*quantity})),totalGrams:p.grams*quantity,gross:entry.price*quantity,unitCost:p.unitCost,boleta:entry.boleta||'No',payment:entry.payment||'Pendiente',status:entry.status||'Por hacer',titheDone:false};
  entry.iva=entry.boleta==='Sí'?entry.gross*19/119:0;entry.net=entry.gross-entry.iva;entry.cost=entry.unitCost*quantity;entry.profit=entry.net-entry.cost;entry.margin=entry.net?entry.profit/entry.net:0;entry.tithe=Math.round(Math.max(0,entry.profit)*.1);entry.tithePending=entry.payment==='Pagado'?entry.tithe:0;entry.stockAlert='OK';state.sales.unshift(entry);
 }else if(kind==='purchases'){
  entry={...entry,row:Math.max(5,...state.purchases.map(o=>o.row))+1,grams:entry.category==='Filamento'?entry.rolls*entry.gramsPerRoll:0,pricePerGram:entry.rolls*entry.gramsPerRoll?entry.total/(entry.rolls*entry.gramsPerRoll):0,paidQuotas:0,quotaBalance:entry.total};state.purchases.unshift(entry);
  const found=state.inventory.find(i=>i.color===entry.color);if(found){found.costPerGram=entry.pricePerGram}
  else if(entry.category==='Filamento'&&entry.color&&!found){state.inventory.push({row:state.inventory.length+3,color:entry.color,initial:0,purchases:entry.received?entry.grams:0,reserved:0,printed:0,waste:0,physical:0,available:0,status:'OK',toBuy:0,costPerGram:entry.pricePerGram})}
 }else if(kind==='waste'){
  entry={...entry,row:Math.max(6,...state.wasteLogs.map(o=>o.row))+1,cost:entry.grams*(state.inventory.find(i=>i.color===entry.color)?.costPerGram||0)};state.wasteLogs.unshift(entry);
 }
 recalculation();return entry;
}
function demoPatch(kind,row,payload){
 const key=kind==='orders'?'sales':kind==='products'?'products':'purchases';const target=state[key].find(o=>o.row===row);if(!target)throw Object.assign(new Error('Registro no encontrado.'),{status:404});
 Object.assign(target,payload);
 if(kind==='products'){target.grams=target.colors.reduce((a,c)=>a+c.grams,0);target.unitCost=target.colors.reduce((a,c)=>a+c.grams*(state.inventory.find(i=>i.color===c.color)?.costPerGram||15),0)+target.hours*26.52+target.extras;target.profit=target.price-target.unitCost;target.margin=target.price?target.profit/target.price:0;}
 if(kind==='orders')target.tithePending=target.payment==='Pagado'&&!target.titheDone?target.tithe:0;
 recalculation();return target;
}
function demoSettings(payload){
 if(payload.percent!==undefined)state.goal.percent=payload.percent;
 if(payload.machine!==undefined)state.goal.machine=payload.machine;
 if(payload.price!==undefined)state.goal.price=payload.price;
 if(payload.initialSaved!==undefined)state.goal.initialSaved=payload.initialSaved;
 if(payload.estimatedMonthlySales!==undefined)state.goal.estimatedMonthlySales=payload.estimatedMonthlySales;
 if(payload.saved!==undefined){const m=state.months[payload.monthIndex];if(m)m.saved=payload.saved}
 if(payload.expenses!==undefined){const m=state.months[payload.monthIndex];if(m)m.expenses=payload.expenses}
 recalculation();return state.goal;
}

return {snapshot:demoState,create:demoCreate,patch:demoPatch,settings:demoSettings};
}
