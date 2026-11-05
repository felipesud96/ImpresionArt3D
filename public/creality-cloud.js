// Acceso remoto seguro sin puente local: no se almacenan contraseñas,
// cookies o tokens de Creality Cloud ni se simula telemetría inexistente.
export const CREALITY_CLOUD_HOME='https://www.crealitycloud.com/';
export const CREALITY_PRINTER_NAME='Ender-3 V3 KE-053A';

export function validateCrealityPanelUrl(value){
 const raw=String(value??'').trim();
 if(!raw)return CREALITY_CLOUD_HOME;
 let url;
 try{url=new URL(raw)}catch{throw new Error('Introduce una dirección HTTPS válida de Creality Cloud.');}
 // Restringimos el destino a los dominios oficiales para prevenir sitios
 // de suplantación. Rechazamos partes donde pueden ir secretos de sesión.
 if(url.protocol!=='https:'||!['crealitycloud.com','www.crealitycloud.com'].includes(url.hostname)
   ||url.username||url.password||url.search||url.hash||url.port)
  throw new Error('Solo se permiten enlaces HTTPS de crealitycloud.com, sin parámetros ni códigos de sesión.');
 return url.href;
}

export function crealityCloudCard({icon,esc,printerUrl=CREALITY_CLOUD_HOME}={}){
 const link=validateCrealityPanelUrl(printerUrl);
 return `<section class="card panel-pad creality-cloud-panel" aria-label="Acceso remoto a tu impresora Creality">
  <div class="section-head">
   <h2>${icon('printer')} Mi impresora · ${esc(CREALITY_PRINTER_NAME)}</h2>
   <span class="pill">Creality Cloud</span>
  </div>
  <p>Tu Ender-3 V3 KE ya está vinculada a Creality Cloud. Desde aquí puedes abrir su panel remoto sin usar un computador como puente.</p>
  <div class="creality-cloud-actions">
    <a class="button primary" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('chevron')} Abrir monitoreo remoto</a>
    <button class="button" type="button" data-action="configure-creality-link">Enlace directo</button>
  </div>
  <p class="subtle-note">El progreso y las temperaturas se consultan en Creality Cloud. <strong>ImpresionArt3D aún no los sincroniza dentro de esta página.</strong> No se utilizan contraseñas, tokens ni cámaras.</p>
 </section>`;
}
