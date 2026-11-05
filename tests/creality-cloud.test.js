import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCrealityPanelUrl,crealityCloudCard,CREALITY_CLOUD_HOME} from '../public/creality-cloud.js';
import {productionPage} from '../public/boards.js';

const helpers={
 pageHead:(a,b)=>'<header>'+a+' '+b+'</header>',
 icon:()=>'<svg aria-hidden="true"></svg>',
 esc:v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 amount:x=>String(x),
 pill:()=>'<span></span>'
};
test('Enlace predeterminado seguro sin pedir contraseñas ni puentes',()=>{
 assert.equal(validateCrealityPanelUrl(''),CREALITY_CLOUD_HOME);
 assert.equal(validateCrealityPanelUrl('https://www.crealitycloud.com/device/123'),'https://www.crealitycloud.com/device/123');
});

test('No admite URLs de suplantación, protocolos inseguros ni tokens en el enlace',()=>{
 for(const url of [
  'http://www.crealitycloud.com/',
  'https://crealitycloud.com.evil.test',
  'https://evil.test/',
  'https://user:pass@www.crealitycloud.com/',
  'https://www.crealitycloud.com/?token=secreto',
  'https://www.crealitycloud.com/#session=secreto',
  'https://www.crealitycloud.com:8443/path',
  'javascript:alert(1)'
 ]){
  assert.throws(()=>validateCrealityPanelUrl(url));
 }
});

test('Producción ofrece acceso a Creality Cloud sin fingir telemetría',()=>{
 const state={insights:{production:{pendingOrders:0,pendingHours:0,late:0,columns:[]}}};
 const html=productionPage(state,helpers,'');
 assert.match(html,/Ender-3 V3 KE-053A/);
 assert.match(html,/Abrir monitoreo remoto/);
 assert.match(html,/ImpresionArt3D aún no los sincroniza/);
 assert.match(html,/href="https:\/\/www.crealitycloud.com\/"/);
 assert.doesNotMatch(html,/25% completado|Temperatura actual: 24/);
});

test('Un enlace permitido permanece escapado en el HTML y se abre fuera de la app',()=>{
 const html=crealityCloudCard({...helpers,printerUrl:'https://www.crealitycloud.com/device/test'});
 assert.match(html,/target="_blank" rel="noopener noreferrer"/);
 assert.match(html,/href="https:\/\/www.crealitycloud.com\/device\/test"/);
});
