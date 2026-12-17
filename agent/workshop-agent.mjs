#!/usr/bin/env node
// Agente del taller: corre en un Raspberry Pi (o PC) siempre encendido, en la misma red que la impresora.
// Solo hace conexiones SALIENTES: pregunta a la app por trabajos aprobados, los lamina, los sube a Moonraker
// y los inicia únicamente cuando tú confirmas "Cama libre" en la app. Sin dependencias (Node 20+).
//
// Variables de entorno:
//   APP_URL        https://tu-app.onrender.com
//   AGENT_TOKEN    el mismo valor configurado en Render (mínimo 24 caracteres)
//   MOONRAKER_URL  http://192.168.1.50:7125   (o :4408 si tu firmware lo expone ahí)
//   SLICER_CMD     comando de laminado; usa {input} (3MF) y {outdir} (carpeta de salida). Ejemplo OrcaSlicer:
//                  orca-slicer --slice 0 --load-settings "/home/pi/perfil/maquina.json;/home/pi/perfil/proceso.json" --load-filaments /home/pi/perfil/filamento.json --outputdir {outdir} {input}
//   POLL_SECONDS   cada cuánto preguntar (por defecto 15)
import {mkdtempSync,writeFileSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const trim=u=>String(u||'').replace(/\/+$/,'');

export function createAgent({appUrl,token,moonraker,slicerCmd,fetchFn=fetch,run=defaultRun,log=console.log}){
  const app=(path,opts={})=>fetchFn(trim(appUrl)+path,{...opts,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(opts.headers||{})}})
    .then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('App respondió '+r.status));return j});
  const printer=(path,opts)=>fetchFn(trim(moonraker)+path,opts).then(async r=>{if(!r.ok)throw new Error('Impresora respondió '+r.status+' en '+path);return r.json().catch(()=>({}))});
  const report=(id,state,message,extra={})=>app(`/api/agent/jobs/${id}/report`,{method:'POST',body:JSON.stringify({state,message,...extra})});
  let active=null;   // trabajo que se está imprimiendo ahora

  async function slice(job){
    const dir=mkdtempSync(join(tmpdir(),'pive-'));
    try{
      const input=join(dir,job.fileName);writeFileSync(input,Buffer.from(job.threeMfBase64,'base64'));
      const cmd=slicerCmd.replaceAll('{input}',JSON.stringify(input)).replaceAll('{outdir}',JSON.stringify(dir));
      await run(cmd);
      const out=readdirSync(dir).find(f=>/\.gcode$/i.test(f));
      if(!out)throw new Error('El laminador no generó un archivo G-code.');
      return {name:`${job.reference}.gcode`,bytes:readFileSync(join(dir,out))};
    }finally{rmSync(dir,{recursive:true,force:true})}
  }
  async function upload(gcode){
    const form=new FormData();form.append('root','gcodes');form.append('file',new Blob([gcode.bytes]),gcode.name);
    await printer('/server/files/upload',{method:'POST',body:form});
  }
  async function printerState(){
    const j=await printer('/printer/objects/query?print_stats');return j?.result?.status?.print_stats?.state||'unknown';
  }

  // Una vuelta del agente. Devuelve un texto corto con lo que hizo (útil para pruebas y registro).
  async function tick(){
    // 1) Vigilar la impresión en curso.
    if(active){
      const s=await printerState();
      if(s==='complete'){await report(active,'done','Impresión terminada');active=null;return 'terminada'}
      if(s==='error'||s==='cancelled'){await report(active,'failed','La impresora reportó: '+s);active=null;return 'fallida'}
      return 'imprimiendo';
    }
    // 2) Iniciar lo que el administrador confirmó con "Cama libre".
    const {start=[]}=await app('/api/agent/commands');
    if(start.length){
      const cmd=start[0];
      if(await printerState()==='printing'){await report(cmd.id,'failed','La impresora ya estaba imprimiendo');return 'ocupada'}
      await printer('/printer/print/start?filename='+encodeURIComponent(cmd.gcode),{method:'POST'});
      await report(cmd.id,'printing','Imprimiendo');active=cmd.id;return 'iniciada';
    }
    // 3) Laminar el siguiente trabajo aprobado y dejarlo listo en la impresora (no se inicia solo).
    const {job}=await app('/api/agent/claim',{method:'POST',body:'{}'});
    if(!job)return 'sin trabajos';
    try{
      const gcode=await slice(job);await upload(gcode);
      await report(job.id,'ready','Listo en la impresora: confirma "Cama libre" para iniciar',{gcode:gcode.name});
      return 'laminado';
    }catch(e){await report(job.id,'failed',e.message).catch(()=>{});return 'error: '+e.message}
  }
  return {tick};
}
function defaultRun(cmd){return new Promise((resolve,reject)=>execFile('/bin/sh',['-c',cmd],{timeout:15*60*1000,maxBuffer:20e6},(e,so,se)=>e?reject(new Error('Falló el laminador: '+String(se||e.message).slice(0,200))):resolve(so)))}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {APP_URL,AGENT_TOKEN,MOONRAKER_URL,SLICER_CMD,POLL_SECONDS}=process.env;
  if(!APP_URL||!AGENT_TOKEN||!MOONRAKER_URL||!SLICER_CMD){console.error('Faltan APP_URL, AGENT_TOKEN, MOONRAKER_URL o SLICER_CMD. Revisa agent/README.md');process.exit(1)}
  const agent=createAgent({appUrl:APP_URL,token:AGENT_TOKEN,moonraker:MOONRAKER_URL,slicerCmd:SLICER_CMD});
  const every=Math.max(5,Number(POLL_SECONDS)||15)*1000;
  for(;;){try{const r=await agent.tick();if(r!=='sin trabajos')console.log(new Date().toISOString(),r)}catch(e){console.error(new Date().toISOString(),'Error:',e.message)}await sleep(every)}
}
