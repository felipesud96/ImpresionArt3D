// Genera en el servidor el 3MF de una solicitud (el agente del taller lo descarga para laminar).
import {readFileSync} from 'node:fs';
import {parseFont,fitName} from '../public/name-relief.js';
import {buildThreeMF} from '../public/model-3mf.js';
import {configFor} from '../public/custom-requests-admin.js';
let font=null;
export function requestThreeMF(data,request){
  const cfg=configFor(data.state,request.code);
  if(!cfg)throw Object.assign(new Error('El producto ya no tiene configuración de nombre.'),{status:409});
  font||=(b=>parseFont(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))(readFileSync(new URL('../public/fonts/Pacifico-Regular.ttf',import.meta.url)));
  const fit=fitName({font,silhouette:cfg.silhouette},request.name,cfg.params);
  if(!fit.polygons.length)throw Object.assign(new Error('No se pudo dibujar el nombre.'),{status:409});
  return {fit,bytes:buildThreeMF({silhouette:cfg.silhouette,namePolygons:fit.polygons,baseMm:cfg.params.baseMm,relieveMm:cfg.params.relieveMm,title:`${request.productName} ${request.name}`})};
}
