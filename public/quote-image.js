// Cotización en imagen: diseño cálido de ImpresionArt3D, sin servicios externos.
// El mismo SVG se usa en la vista previa y se convierte a PNG para WhatsApp.
export const QUOTE_WIDTH=1080,QUOTE_HEIGHT=1350;
export const quoteClp=value=>'$'+Math.round(Number(value)||0).toLocaleString('es-CL');
export const quoteEscape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const crop=(value,length=50)=>{const s=String(value||'').trim();return s.length>length?s.slice(0,length-1)+'…':s};
const line=(x,y,value,opts='')=>'<text x="'+x+'" y="'+y+'" '+opts+'>'+quoteEscape(value)+'</text>';
export function quotationData({quote,customer='',phone='',colors=[],photoUnits=0,photoLabel='Fotografía impresa',photoUnitPrice=0,notes='',date=new Date(),delivery=''}={}){
 if(!quote?.product||!Number.isFinite(Number(quote.gross)))throw new Error('Calcula primero una cotización válida.');
 const count=Number(photoUnits??0);
 const quantity=Number(quote.quantity)||0;
 if(!Number.isSafeInteger(count)||count<0||count>quantity)throw new Error('La cantidad con foto debe estar entre 0 y las unidades cotizadas.');
 const price=Number(photoUnitPrice)||0;
 if(!Number.isFinite(price)||price<0)throw new Error('El precio de la foto no es válido.');
 const baseTotal=Math.round(Number(quote.gross)||0);
 const surcharge=Math.round(count*price);
 const yyyy=date.getFullYear(),mm=String(date.getMonth()+1).padStart(2,'0'),dd=String(date.getDate()).padStart(2,'0');
 return {customer:String(customer||'Cliente').trim(),phone:String(phone||'').trim(),
  product:String(quote.product.name||quote.product.code||'Producto'),
  code:String(quote.product.code||''),quantity,colors:colors.filter(Boolean).map(String),
  unitPrice:Number(quote.unitPrice)||0,photoUnits:count,photoLabel:String(photoLabel||'Fotografía impresa'),
  photoUnitPrice:price,baseTotal,surcharge,total:baseTotal+surcharge,
  date:dd+'/'+mm+'/'+yyyy,delivery:String(delivery||''),notes:String(notes||'').trim()};
}
export function quoteSvg(data){
 const q=data;
 const dark='#48392e',muted='#7d6a5a',border='#c9b6a3',botanical='#bba68d',card='#fffaf4';
 const flower=(x,y,scale,flip=1)=>`<g transform="translate(${x} ${y}) scale(${scale*flip} ${scale})" fill="none" stroke="${botanical}" stroke-width="3.7" opacity=".58">
  <path d="M0 130 Q34 66 110 0"/>
  <path d="M34 74 Q-12 36 12 12 Q52 26 34 74Z" fill="#d2c2af" fill-opacity=".46"/>
  <path d="M63 44 Q73-3 111-14 Q111 21 63 44Z" fill="#d2c2af" fill-opacity=".46"/>
  <path d="M82 23 Q33 4 40-30 Q73-28 82 23Z" fill="#d2c2af" fill-opacity=".46"/>
  <path d="M17 105 Q-26 86-25 52 Q3 63 17 105Z" fill="#d2c2af" fill-opacity=".46"/>
 </g>`;
 const rows=[
  ['Producto',crop(q.product,37)],
  ['Color',crop(q.colors.join(' · ')||'Según selección',48)],
  ['Cantidad',q.quantity+' unidad(es)'],
  [q.photoLabel,crop(q.photoUnits?'Sí · '+q.photoUnits+' unidad(es)':'No',43)],
  ['Precio base',quoteClp(q.baseTotal)],
  ['Adicional foto',quoteClp(q.surcharge)]
 ];
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${QUOTE_WIDTH}" height="${QUOTE_HEIGHT}" viewBox="0 0 1080 1350" role="img" aria-label="Cotización de ImpresionArt3D">
 <defs>
  <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffaf5"/><stop offset=".52" stop-color="#f7efe6"/><stop offset="1" stop-color="#fffdf9"/></linearGradient>
  <linearGradient id="pill" x1="0" x2="1"><stop stop-color="#f4e8db"/><stop offset=".5" stop-color="#e8d5c1"/><stop offset="1" stop-color="#f4e8db"/></linearGradient>
  <filter id="gentle"><feGaussianBlur stdDeviation="35"/></filter>
 </defs>
 <rect width="1080" height="1350" fill="url(#paper)"/>
 <ellipse cx="110" cy="50" rx="300" ry="180" fill="#e9daca" opacity=".4" filter="url(#gentle)"/>
 <ellipse cx="1090" cy="1320" rx="250" ry="210" fill="#f1e1d1" opacity=".47" filter="url(#gentle)"/>
 <rect x="34" y="30" width="1012" height="1290" rx="39" fill="none" stroke="${border}" stroke-width="3"/>
 ${flower(830,70,1.15)}${flower(77,1085,1.14)}
 <!-- Simple line-art printer emblem -->
 <circle cx="540" cy="147" r="80" fill="#fff9f3" stroke="${dark}" stroke-width="3"/>
 <g fill="none" stroke="${dark}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
  <rect x="493" y="151" width="94" height="49" rx="7"/>
  <path d="M540 151 V105 Q540 91 554 91 H566 Q585 91 585 110 V121"/>
  <path d="M528 126 H554 L548 151 H535Z"/>
  <path d="M494 189 H586 V206 H494Z" fill="#fff4e9"/>
 </g>
 ${line(540,278,'IMPRESIONART3D','text-anchor="middle" fill="'+dark+'" font-family="Georgia,serif" font-size="57" font-weight="bold" letter-spacing="1"')}
 ${line(540,322,'Diseñamos lo que tu mente crea','text-anchor="middle" fill="'+muted+'" font-family="cursive,Georgia,serif" font-style="italic" font-size="30"')}
 <rect x="186" y="370" width="708" height="96" rx="48" fill="url(#pill)"/>
 ${line(540,438,'COTIZACIÓN','text-anchor="middle" fill="'+dark+'" font-family="Georgia,serif" font-size="66" font-weight="bold" letter-spacing="4"')}
 ${line(100,533,'Cliente:','fill="'+muted+'" font-family="sans-serif" font-size="30"')}
 ${line(229,533,crop(q.customer,27),'fill="'+dark+'" font-family="Georgia,serif" font-size="31" font-style="italic"')}
 ${line(788,533,'Fecha: '+q.date,'text-anchor="middle" fill="'+muted+'" font-family="sans-serif" font-size="26"')}
 <path d="M160 578 H490 M590 578 H920" stroke="${border}" stroke-width="2"/>
 ${line(540,587,'♥','text-anchor="middle" fill="#b59c83" font-family="serif" font-size="30"')}
 <rect x="111" y="628" width="858" height="452" rx="34" fill="${card}" stroke="${border}" stroke-width="2"/>
 ${rows.map(([label,value],i)=>`<g>
   ${i?'<path d="M164 '+(691+i*63)+' H916" stroke="#ddcdbd" stroke-width="1.5"/>':''}
   ${line(165,675+i*63,label+':','fill="'+dark+'" font-family="Georgia,serif" font-size="27" font-weight="bold"')}
   ${line(910,675+i*63,value,'text-anchor="end" fill="'+dark+'" font-family="sans-serif" font-size="27"')}
  </g>`).join('')}
 ${q.notes?line(165,1036,'Observaciones: '+crop(q.notes,69),'fill="'+muted+'" font-family="sans-serif" font-size="19"'):''}
 ${q.delivery?line(165,1063,'Entrega orientativa: '+crop(q.delivery,35),'fill="'+muted+'" font-family="sans-serif" font-size="19"'):''}
 <rect x="192" y="1111" width="696" height="99" rx="49" fill="url(#pill)"/>
 ${line(540,1178,'TOTAL: '+quoteClp(q.total),'text-anchor="middle" fill="'+dark+'" font-family="Georgia,serif" font-size="57" font-weight="bold"')}
 ${line(540,1246,'Gracias por cotizar con nosotros','text-anchor="middle" fill="'+dark+'" font-family="cursive,Georgia,serif" font-size="35" font-style="italic"')}
 ${line(540,1283,'Valores en CLP · Sujeto a confirmación de disponibilidad','text-anchor="middle" fill="'+muted+'" font-family="sans-serif" font-size="20"')}
 </svg>`;
}
export function quoteImageName(data){
 const slug=String(data.customer||'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,36).replace(/^-|-$/g,'')||'cliente';
 return 'Cotizacion_ImpresionArt3D_'+slug+'.png';
}
export async function quotePngBlob(data){
 const svg=quoteSvg(data),blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob);
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{
   img.onload=resolve;img.onerror=()=>reject(new Error('No se pudo generar la imagen de la cotización.'));
   img.src=url;
  });
  const canvas=document.createElement('canvas');canvas.width=QUOTE_WIDTH;canvas.height=QUOTE_HEIGHT;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('El navegador no permite generar imágenes.');
  ctx.drawImage(img,0,0,QUOTE_WIDTH,QUOTE_HEIGHT);
  return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo guardar la imagen.')),'image/png'));
 }finally{URL.revokeObjectURL(url)}
}
export async function downloadQuotePng(data){
 const blob=await quotePngBlob(data),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=quoteImageName(data);document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),5000);
 return blob;
}
export async function shareQuotePng(data){
 const blob=await quotePngBlob(data),file=new File([blob],quoteImageName(data),{type:'image/png'});
 if(!navigator.share||!navigator.canShare?.({files:[file]}))return false;
 await navigator.share({files:[file],title:'Cotización ImpresionArt3D',text:'Te compartimos tu cotización de ImpresionArt3D.'});
 return true;
}
