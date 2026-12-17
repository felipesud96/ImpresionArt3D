import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoStore} from '../server/demo.js';
import {createImportedState,applyDatabaseAction} from '../server/postgres-state.js';
import {createCustomRequest,decideCustomRequest,claimNextPrintJob,reportPrint,requestPrintStart,printCommands,retryPrint,listCustom,registerPrintWaste,printCalibration,customQuote,markManualDone} from '../server/custom-orders.js';
import {requestThreeMF} from '../server/custom-3mf.js';
import {createAgent} from '../agent/workshop-agent.mjs';

const sq=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
function setup(){
  const data=createImportedState(makeDemoStore().snapshot());
  data.state.packaging={enabled:true,items:[],purchases:[],assignments:[]};
  data.state.extras={enabled:true,payments:[],savings:[],expenses:[],cashByMonth:{}};
  applyDatabaseAction(data,'set-energy',{averageWatts:160});
  applyDatabaseAction(data,'add-tariff',{effectiveFrom:'2026-11-01',clpPerKwh:250});
  applyDatabaseAction(data,'create-product',{code:'ESF',name:'Esfera',price:4500,hours:1.5,colors:[{color:'Blanco',grams:11}],
    nameRelief:{enabled:true,silhouette:[[sq(-30,-12,41,-8)],[sq(-30,-12,-16,8)],[sq(31,-12,41,6)],[sq(-30,10,41,14)]].map(x=>x[0]?[x[0]]:x),template:{name:'x'}}});
  applyDatabaseAction(data,'publish-product',{code:'ESF',published:true});
  createCustomRequest(data,{code:'ESF',quantity:1,boleta:'No',tier:'normal',name:'Ana',customer:'Cli',phone:'912345678'});
  const id=listCustom(data).requests[0].id;decideCustomRequest(data,{id,decision:'approve'});
  return {data,id};
}
test('flujo completo: cola → laminado → listo → cama libre → imprimiendo → listo',()=>{
  const {data,id}=setup();
  assert.equal(listCustom(data).requests[0].print.state,'queued');
  const {job}=claimNextPrintJob(data);assert.equal(job.id,id);
  assert.equal(claimNextPrintJob(data).job,null);                       // no se entrega dos veces
  reportPrint(data,{id,state:'ready',gcode:'P-1.gcode'});
  assert.throws(()=>requestPrintStart(data,{id}),/cama/i);              // sin confirmar no inicia
  requestPrintStart(data,{id,bedClear:true});
  assert.deepEqual(printCommands(data).start,[{id,gcode:'P-1.gcode'}]);
  reportPrint(data,{id,state:'printing'});
  const sale=()=>data.state.sales.find(s=>s.row===listCustom(data).requests[0].orderRow);
  assert.equal(sale().status,'Imprimiendo');
  reportPrint(data,{id,state:'done'});assert.equal(sale().status,'Impreso');
});
test('transiciones inválidas, nombre de G-code y reintento',()=>{
  const {data,id}=setup();
  assert.throws(()=>reportPrint(data,{id,state:'done'}),/no permitida/);
  claimNextPrintJob(data);
  assert.throws(()=>reportPrint(data,{id,state:'ready',gcode:'../../x.sh'}),/G-code/);
  reportPrint(data,{id,state:'failed',message:'boom'});
  assert.throws(()=>requestPrintStart(data,{id,bedClear:true}),/no está listo|todavía/);
  retryPrint(data,{id});assert.equal(listCustom(data).requests[0].print.state,'queued');
});
test('solo una impresión a la vez',()=>{
  const {data,id}=setup();claimNextPrintJob(data);reportPrint(data,{id,state:'ready',gcode:'a.gcode'});requestPrintStart(data,{id,bedClear:true});
  assert.throws(()=>requestPrintStart(data,{id,bedClear:true}),/no está listo|en curso/);
});
test('el servidor genera el 3MF de la solicitud',async()=>{
  const {data}=setup();const {fit,bytes}=await requestThreeMF(data,listCustom(data).requests[0]);
  assert.ok(bytes.length>1000);assert.ok(fit.polygons.length);assert.equal(String.fromCharCode(...bytes.slice(0,2)),'PK');
});
test('agente: lamina, sube, espera confirmación, inicia y reporta',async()=>{
  const calls=[],reports=[];let state='standby',start=[],job={id:'abc',reference:'P-1',fileName:'P-1.3mf',threeMfBase64:Buffer.from('3mf').toString('base64')};
  const fetchFn=async(url,opts={})=>{
    const u=new URL(url);calls.push(opts.method+' '+u.pathname);
    const ok=b=>({ok:true,status:200,json:async()=>b});
    if(u.pathname==='/api/agent/commands')return ok({start});
    if(u.pathname==='/api/agent/claim'){const j=job;job=null;return ok({job:j})}
    if(u.pathname.endsWith('/report')){reports.push(JSON.parse(opts.body));return ok({ok:true})}
    if(u.pathname==='/server/files/upload')return ok({});
    if(u.pathname==='/printer/print/start'){state='printing';return ok({})}
    if(u.pathname==='/printer/objects/query')return ok({result:{status:{print_stats:{state}}}});
    throw new Error('ruta inesperada '+u.pathname);
  };
  const agent=createAgent({appUrl:'https://app',token:'t'.repeat(24),moonraker:'http://imp:7125',slicerCmd:'slice {input} {outdir}',fetchFn,log:()=>{},
    run:async cmd=>{const [,,out]=cmd.match(/slice "(.+)" "(.+)"/);(await import('node:fs')).writeFileSync(out+'/x.gcode','G1')}});
  assert.equal(await agent.tick(),'laminado');
  assert.deepEqual(reports.map(r=>r.state),['ready']);assert.equal(reports[0].gcode,'P-1.gcode');
  assert.ok(calls.includes('POST /server/files/upload'));assert.ok(!calls.includes('POST /printer/print/start'));
  start=[{id:'abc',gcode:'P-1.gcode'}];assert.equal(await agent.tick(),'iniciada');start=[];
  assert.equal(await agent.tick(),'imprimiendo');
  state='complete';assert.equal(await agent.tick(),'terminada');
  assert.deepEqual(reports.map(r=>r.state),['ready','printing','done']);
});
test('agente: si falla el laminador reporta el error',async()=>{
  const reports=[];const fetchFn=async(url,opts={})=>{const u=new URL(url);const ok=b=>({ok:true,json:async()=>b});
    if(u.pathname==='/api/agent/commands')return ok({start:[]});
    if(u.pathname==='/api/agent/claim')return ok({job:{id:'z',reference:'P-2',fileName:'P-2.3mf',threeMfBase64:'AA=='}});
    if(u.pathname.endsWith('/report')){reports.push(JSON.parse(opts.body));return ok({})}throw new Error('x')};
  const agent=createAgent({appUrl:'https://app',token:'t',moonraker:'http://i',slicerCmd:'x',fetchFn,run:async()=>{throw new Error('Falló el laminador')}});
  assert.match(await agent.tick(),/error/);assert.equal(reports[0].state,'failed');
});

test('horas reales, calibración del estimado y merma por impresión fallida',()=>{
  const {data,id}=setup();
  const req=()=>listCustom(data).requests[0];
  assert.ok(req().estimatedHours>0);
  assert.equal(printCalibration(data).factor,1);
  claimNextPrintJob(data);reportPrint(data,{id,state:'ready',gcode:'P-1.gcode'});requestPrintStart(data,{id,bedClear:true});
  reportPrint(data,{id,state:'printing'});
  req().print.startedAt=new Date(Date.now()-3*36e5).toISOString();            // simula 3 h de impresión
  reportPrint(data,{id,state:'failed',message:'cancelled'});
  assert.ok(Math.abs(req().print.actualHours-3)<0.05);
  assert.throws(()=>registerPrintWaste(data,{id,grams:0}),/gramos/);
  const before=data.state.wasteLogs.length;
  registerPrintWaste(data,{id,grams:7,color:'Blanco'});
  assert.equal(data.state.wasteLogs.length,before+1);assert.equal(data.state.wasteLogs[0].reason,'Impresión fallida');
  assert.throws(()=>registerPrintWaste(data,{id,grams:7,color:'Blanco'}),/ya fue/);
});
test('la calibración sube el estimado cuando la impresora tarda más de lo previsto',()=>{
  const {data}=setup();
  const reqs=listCustom(data).requests;
  const base=customQuote(data,{code:'ESF',quantity:1,boleta:'No'}).estimatedHours;
  for(let i=0;i<3;i++)reqs.unshift({id:'x'+i,estimatedHours:2,print:{state:'done',actualHours:3}});
  data.customOrders.requests=reqs;
  const cal=printCalibration(data);assert.equal(cal.factor,1.5);
  assert.ok(Math.abs(customQuote(data,{code:'ESF',quantity:1,boleta:'No'}).estimatedHours-base*1.5)<0.02);
});

test('pedido con varios nombres: una referencia, un solo pedido y se imprime esfera por esfera',()=>{
  const {data}=setup();
  data.customOrders.requests.length=0;
  const r=createCustomRequest(data,{code:'ESF',boleta:'No',tier:'normal',customer:'Cli',phone:'912345678',
    items:[{name:'Ana',quantity:2},{name:'Luis',quantity:1},{name:'Marta',quantity:3}]});
  assert.equal(r.quantity,6);assert.equal(r.names.length,3);
  const reqs=listCustom(data).requests;
  assert.equal(reqs.length,3);assert.ok(reqs.every(x=>x.reference===r.reference));
  assert.equal(reqs.reduce((a,x)=>a+x.total,0),r.total);                // el reparto cuadra al peso
  assert.throws(()=>createCustomRequest(data,{code:'ESF',boleta:'No',tier:'normal',customer:'C',phone:'912345678',items:Array.from({length:11},(_,i)=>({name:'N'+String.fromCharCode(97+i),quantity:1}))}),/hasta 10/);
  const salesBefore=data.state.sales.length;
  decideCustomRequest(data,{id:reqs[1].id,decision:'approve'});          // aprobar cualquiera aprueba todo
  assert.equal(data.state.sales.length,salesBefore+1);
  const after=listCustom(data).requests;
  assert.ok(after.every(x=>x.status==='Aprobada'&&x.orderRow===after[0].orderRow&&x.print.state==='queued'));
  const sale=data.state.sales.find(s=>s.row===after[0].orderRow);
  assert.equal(sale.quantity,6);assert.equal(sale.items.length,3);assert.equal(sale.gross,r.total);
  const finish=()=>{const id=claimNextPrintJob(data).job.id;reportPrint(data,{id,state:'ready',gcode:'P.gcode'});requestPrintStart(data,{id,bedClear:true});reportPrint(data,{id,state:'printing'});reportPrint(data,{id,state:'done'})};
  finish();assert.equal(sale.status,'Imprimiendo');
  finish();assert.notEqual(sale.status,'Impreso');
  finish();assert.equal(sale.status,'Impreso');
});

test('un nombre con falla grave se marca para hacer a mano, no entra a la cola y el pedido espera',()=>{
  const {data}=setup();
  data.customOrders.requests.length=0;
  createCustomRequest(data,{code:'ESF',boleta:'No',tier:'normal',customer:'Cli',phone:'912345678',items:[{name:'Ana',quantity:1},{name:'Luis',quantity:1}]});
  const reqs=listCustom(data).requests;
  reqs[1].review={manual:true,problems:['La primera letra no se apoya en la hoja.']};      // simula una falla grave
  decideCustomRequest(data,{id:reqs[0].id,decision:'approve'});
  const [a,b]=listCustom(data).requests;
  assert.equal(a.print.state,'queued');assert.equal(b.print.state,'manual');
  assert.equal(claimNextPrintJob(data).job.id,a.id);assert.equal(claimNextPrintJob(data).job,null);   // lo manual no va al laminador
  reportPrint(data,{id:a.id,state:'ready',gcode:'P.gcode'});requestPrintStart(data,{id:a.id,bedClear:true});reportPrint(data,{id:a.id,state:'printing'});reportPrint(data,{id:a.id,state:'done'});
  const sale=data.state.sales.find(s=>s.row===a.orderRow);
  assert.notEqual(sale.status,'Impreso');                                                    // falta la pieza manual
  markManualDone(data,{id:b.id});assert.equal(sale.status,'Impreso');
  assert.throws(()=>markManualDone(data,{id:b.id}),/a mano/);
});

test('texto sobre una superficie: el servidor arma el 3MF con el modelo original guardado',async()=>{
  const {extrude,buildSurfaceThreeMF}=await import('../public/model-3mf.js');
  const {trianglesFromThreeMF}=await import('../public/name-relief.js');
  const {data}=setup();
  const ring=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
  const soup=m=>{const o=[];for(const i of m.t)o.push(m.v[3*i],m.v[3*i+1],m.v[3*i+2]);return o};
  const original=buildSurfaceThreeMF({tris:new Float32Array([...soup(extrude([[ring(-40,-25,40,25)]],0,6)),...soup(extrude([[ring(-5,-5,5,5)]],6,40))]),namePolygons:[[ring(0,0,1,1)]],z0:0,relieveMm:0.01});
  const product=data.state.products.find(p=>p.code==='ESF');
  product.nameRelief={...product.nameRelief,params:{...product.nameRelief.params,superficieZ:6},template:{name:'x.3mf',path:'templates/abc.3mf'}};
  let asked=null;
  const {fit,bytes}=await requestThreeMF(data,listCustom(data).requests[0],{loadModel:async path=>{asked=path;return original}});
  assert.equal(asked,'templates/abc.3mf');
  const tris=await trianglesFromThreeMF(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  let zmax=-Infinity;for(let i=2;i<tris.length;i+=3)zmax=Math.max(zmax,tris[i]);
  assert.ok(Math.abs(zmax-40)<1e-3);assert.ok(fit.polygons.length);
});
