import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {colName,fmtDate,findEmptyRow,parseSnapshot} from '../server/schema.js';

const root=new URL('../',import.meta.url);

test('Mapeo de columnas y validación de fechas de Chile',()=>{
 assert.equal(colName(0),'A');assert.equal(colName(4),'E');assert.equal(colName(25),'Z');assert.equal(colName(26),'AA');assert.equal(colName(34),'AI');
 assert.equal(fmtDate('2026-11-02'),'02/11/2026');
 assert.throws(()=>fmtDate('2026-02-30'),/Fecha inválida/);
 assert.equal(findEmptyRow([{row:6},{row:8}]),7);
});

test('Parseo del motor de Google Sheets conserva los campos correctos',()=>{
 const range=(values)=>({values});
 const s=parseSnapshot([
  range([['Código'],['PR01','Nombre','10 cm','Negro',10,'Blanco',5,'',0,15,2,0,0,225,53,0,278,4000,3722,.93,'OK']]),
  range([['N°'],[1,'2026-11-01','02/11/2026','Cliente','PR01','Nombre','',2,4000,8000,'No','',0,8000,278,556,7444,.93,'Pagado','Por hacer','Negro',20,'Blanco',10,'',0,30,'OK',15,744,true,0,15,'']]),
  range([['Mes'],['2026-11-01','02/11/2026','Proveedor','Filamento','Filamento','Negro','Sí',1,1000,1000,15000,15,12.6,'Sí',2395,12605,3,'30/11/2026',0,15000,5000,1,10000]]),
  range([['Color'],['Negro',560,0,20,0,0,560,540,'OK',0,15]]),
  range([['Fecha'],['02/11/2026','Negro','Prueba',5,'Detalle',75]]),
  range([['NOV'],['2026-11-01'],[8000],[0],[556],[0],[75],[7369],[737],[6632],[800],[0],[5000],[.9],[2],[8000]]),
  range([['META'],[0.1],['Nueva 3D'],[450000],[10000],[0],[10000],[440000],[50000],[5000],[88],['2028-01-01'],[.02],['AHORRANDO']]),
  range(Array.from({length:8},(_,i)=>[i, i===6?.19:i===7?.10:0]))
 ]);
 assert.equal(s.products[0].colors[1].grams,5);
 assert.equal(s.sales[0].colors[0].color,'Negro');
 assert.equal(s.sales[0].profit,7444);
 assert.equal(s.purchases[0].color,'Negro');
 assert.equal(s.inventory[0].available,540);
 assert.equal(s.wasteLogs[0].grams,5);
});

test('API de demostración: sesión separada, crear pedido y stock sin alterar Sheets',async t=>{
 const port=12400+Math.floor(Math.random()*1800);
 const proc=spawn(process.execPath,['server/index.js'],{cwd:new URL('../',import.meta.url).pathname,env:{...process.env,DEMO_MODE:'true',PORT:String(port)},stdio:'pipe'});
 t.after(()=>proc.kill('SIGTERM'));
 let ready=false;for(let i=0;i<35;i++){try{const x=await fetch(`http://127.0.0.1:${port}/api/health`);if(x.ok){ready=true;break}}catch{}await delay(90)}
 assert.equal(ready,true,'servidor de demo debe responder');
 const base=`http://127.0.0.1:${port}`;
 const response=await fetch(base+'/api/session');const cookie=response.headers.get('set-cookie').split(';')[0],session=await response.json();
 assert.equal(session.mode,'demo');
 const req=async(path,method='GET',data)=>{const res=await fetch(base+path,{method,headers:{cookie,'X-CSRF-Token':session.csrf,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});return {status:res.status,data:await res.json()}};
 const first=(await req('/api/state')).data;
 assert.equal(first.products.length,4);
 let result=await req('/api/items','POST',{kind:'orders',data:{code:'DEMO-001',client:'Prueba independiente',date:'2026-11-04',quantity:2,price:4500,boleta:'No',payment:'Pendiente',status:'Por hacer',colors:['Blanco','Dorado']}});
 assert.equal(result.status,200,JSON.stringify(result.data));
 const next=(await req('/api/state')).data;
 assert.equal(next.sales.length,first.sales.length+1);
 assert.equal(next.inventory.find(x=>x.color==='Blanco').reserved,first.inventory.find(x=>x.color==='Blanco').reserved+30);
 const denied=await fetch(base+'/api/items',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({kind:'waste',data:{color:'Blanco',date:'2026-11-04',reason:'Prueba',grams:5}})});
 assert.equal(denied.status,403,'CSRF es obligatorio');
 const other=await fetch(base+'/api/session');const secondCookie=other.headers.get('set-cookie').split(';')[0];
 const stateOther=await fetch(base+'/api/state',{headers:{cookie:secondCookie}}).then(r=>r.json());
 assert.equal(stateOther.sales.length,first.sales.length,'una sesión de demo no altera otra');
 result=await req('/api/items','POST',{kind:'waste',data:{date:'2026-11-04',color:'Blanco',reason:'Impresión fallida',grams:5,notes:'Prueba'}});
 assert.equal(result.status,200);
 const afterWaste=(await req('/api/state')).data;
 assert.equal(afterWaste.inventory.find(x=>x.color==='Blanco').available,next.inventory.find(x=>x.color==='Blanco').available-5);
 result=await req('/api/settings','PATCH',{percent:.15,machine:'Modelo futuro',price:600000,initialSaved:10000,estimatedMonthlySales:200000});
 assert.equal(result.status,200);
 assert.equal((await req('/api/state')).data.goal.percent,.15);
 result=await req('/api/items/products/6','PATCH',{name:'Templo 10 cm editado',dimensions:'10 cm',colors:[{color:'Blanco',grams:18},{color:'Dorado',grams:4}],hours:2,magnets:0,extras:0,price:5000});
 assert.equal(result.status,200,JSON.stringify(result.data));
 const updated=(await req('/api/state')).data;
 assert.equal(updated.products.find(x=>x.row===6).name,'Templo 10 cm editado');
 assert.equal(updated.products.find(x=>x.row===6).grams,22);
});
