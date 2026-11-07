import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {saveAndRefresh} from '../public/save-flow.js';

test('Cerrar ventana en cuanto se confirma el guardado, sin esperar recarga de datos',async()=>{
 const calls=[];
 let finishRefresh;
 const refreshGate=new Promise(resolve=>{finishRefresh=resolve});
 const task=saveAndRefresh({
  save:async()=>{calls.push('saved');return {record:{category:'Navidad'}}},
  close:()=>calls.push('closed'),
  onSuccess:()=>calls.push('confirmed'),
  refresh:async()=>{calls.push('refresh-start');await refreshGate;calls.push('refresh-end')}
 });
 // La petición ya resolvió pero el refresco permanece deliberadamente bloqueado.
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,['saved','closed','confirmed','refresh-start']);
 finishRefresh();
 assert.deepEqual(await task,{record:{category:'Navidad'}});
 assert.equal(calls.at(-1),'refresh-end');
});

test('Si el servidor rechaza guardar, conserva la ventana y no anuncia éxito',async()=>{
 const calls=[],error=new Error('La categoría no se guardó');
 await assert.rejects(saveAndRefresh({
  save:async()=>{throw error},
  close:()=>calls.push('closed'),
  onSuccess:()=>calls.push('success'),
  refresh:()=>calls.push('refresh')
 }),/La categoría no se guardó/);
 assert.deepEqual(calls,[]);
});

test('Una recarga fallida no convierte un guardado confirmado en un fallo',async()=>{
 const calls=[],expected={ok:true};
 const result=await saveAndRefresh({
  save:async()=>expected,
  close:()=>calls.push('closed'),
  onSuccess:()=>calls.push('saved'),
  refresh:async()=>{throw new Error('No hay conexión al recargar')},
  onRefreshError:()=>calls.push('reload-warning')
 });
 assert.equal(result,expected);
 assert.deepEqual(calls,['closed','saved','reload-warning']);
});

test('El catálogo y el guardado general usan la misma vía de cierre confiable',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(app,/import \{saveAndRefresh\} from '\.\/save-flow\.js'/);
 assert.match(app,/const save=\(\)=>\{const category=.*?return mutation\('\/api\/categories\/products\//);
 assert.match(app,/buttons=\[\.\.\.\(form\?\.querySelectorAll\('button\[type="submit"\],#catalogSaveCategory'\)/);
 assert.match(app,/close:\(\)=>\{if\(form\?\.isConnected\)closeModal\(\)\}/);
 assert.match(app,/button\.disabled=true;button\.setAttribute\('aria-busy','true'\)/);
});
