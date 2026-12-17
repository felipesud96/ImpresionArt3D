// Cotización en imagen: diseño cálido de ImpresionArt3D, sin servicios externos.
// El mismo SVG se usa en la vista previa y se convierte a PNG para WhatsApp.
export const QUOTE_WIDTH=1080,QUOTE_HEIGHT=1350;
export const quoteClp=value=>'$'+Math.round(Number(value)||0).toLocaleString('es-CL');
export const quoteEscape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const crop=(value,length=50)=>{const s=String(value||'').trim();return s.length>length?s.slice(0,length-1)+'…':s};
const line=(x,y,value,opts='')=>'<text x="'+x+'" y="'+y+'" '+opts+'>'+quoteEscape(value)+'</text>';
const localDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?value.slice(8,10)+'/'+value.slice(5,7)+'/'+value.slice(0,4):String(value||'');
function footerLines(value,max=45){
 const words=String(value||'').trim().split(/\s+/).filter(Boolean),lines=[''];
 for(const word of words){
  const i=lines.length-1;
  if((lines[i]+' '+word).trim().length>max&&lines[i]&&lines.length<2)lines.push(word);
  else if((lines[i]+' '+word).trim().length<=max)lines[i]=(lines[i]+' '+word).trim();
  else lines[i]=lines[i].slice(0,max-1)+'…';
 }
 return lines;
}

export const DEFAULT_QUOTE_THANKS='Gracias por cotizar con nosotros';
export const DEFAULT_QUOTE_PAYMENT='Puedes confirmar tu pedido con abono o con el pago total.';
export function quotationData({quote,customer='',phone='',colors=[],photoUnits=0,photoLabel='Fotografía impresa',photoUnitPrice=0,notes='',date=new Date(),delivery='',deliveryManual=false,thanksText=DEFAULT_QUOTE_THANKS,paymentText=DEFAULT_QUOTE_PAYMENT}={}){
 if(!quote?.product||!Number.isFinite(Number(quote.gross)))throw new Error('Calcula primero una cotización válida.');
 const count=Number(photoUnits??0);
 const quantity=Number(quote.quantity)||0;
 if(!Number.isSafeInteger(count)||count<0||count>quantity)throw new Error('La cantidad con foto debe estar entre 0 y las unidades cotizadas.');
 const price=Number(photoUnitPrice)||0;
 if(!Number.isFinite(price)||price<0)throw new Error('El precio de la foto no es válido.');
 const baseTotal=Math.round(Number(quote.gross)||0);
 const surcharge=Math.round(count*price);
 const dateObject=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)?new Date(date+'T12:00:00'):date;
 if(!(dateObject instanceof Date)||Number.isNaN(dateObject.getTime()))throw new Error('La fecha de cotización no es válida.');
 const yyyy=dateObject.getFullYear(),mm=String(dateObject.getMonth()+1).padStart(2,'0'),dd=String(dateObject.getDate()).padStart(2,'0');
 return {customer:String(customer||'Cliente').trim(),phone:String(phone||'').trim(),
  product:String(quote.product.name||quote.product.code||'Producto'),
  code:String(quote.product.code||''),quantity,colors:colors.filter(Boolean).map(String),
  unitPrice:Number(quote.unitPrice)||0,photoUnits:count,photoLabel:String(photoLabel||'Fotografía impresa'),
  photoUnitPrice:price,baseTotal,surcharge,total:baseTotal+surcharge,
  date:dd+'/'+mm+'/'+yyyy,delivery:String(delivery||''),deliveryManual:!!deliveryManual,notes:String(notes||'').trim(),
   thanksText:String(thanksText||DEFAULT_QUOTE_THANKS).trim().slice(0,48),paymentText:String(paymentText||DEFAULT_QUOTE_PAYMENT).trim().slice(0,90)};
}
// Cotización de varios productos: una fila por línea, subtotal por línea y total.
export function multiQuotationData({customer='',phone='',items=[],rushFee=0,notes='',date='',delivery='',thanksText=DEFAULT_QUOTE_THANKS,paymentText=DEFAULT_QUOTE_PAYMENT}){
 if(!Array.isArray(items)||!items.length)throw new Error('Agrega al menos un producto a la cotización.');
 const rows=items.map(it=>{
  const quantity=Number(it.quantity)||0,unitPrice=Number(it.unitPrice)||0,extra=Math.round(Number(it.extra)||0);
  return {name:String(it.name||it.code||'Producto'),quantity,unitPrice,extra,subtotal:Math.round(quantity*unitPrice+extra),detail:String(it.detail||'')};
 });
 const subtotal=rows.reduce((a,r)=>a+r.subtotal,0),rush=Math.max(0,Math.round(Number(rushFee)||0));
 return {multi:true,customer:String(customer||'Cliente').trim(),phone:String(phone||'').trim(),items:rows,subtotal,rushFee:rush,total:subtotal+rush,
  date:localDate(date),delivery:String(delivery||''),notes:String(notes||'').trim(),
  thanksText:String(thanksText||DEFAULT_QUOTE_THANKS).trim().slice(0,48),paymentText:String(paymentText||DEFAULT_QUOTE_PAYMENT).trim().slice(0,90)};
}
export function multiQuoteSvg(q){
 const dark='#48392e',muted='#7d6a5a',border='#c9b6a3',MAX=9,shown=q.items.slice(0,MAX),more=q.items.length-shown.length;
 const rows=shown.map((r,i)=>{const y=520+i*70;return `${i?`<path d="M110 ${y-34} H970" stroke="${border}" stroke-width="1.5" opacity=".6"/>`:''}
  ${line(110,y,crop(r.name,34),`font-size="27" font-weight="700" fill="${dark}"`)}
  ${line(110,y+28,r.quantity+' un. × '+quoteClp(r.unitPrice)+(r.extra?' + foto '+quoteClp(r.extra):'')+(r.detail?' · '+crop(r.detail,24):''),`font-size="20" fill="${muted}"`)}
  ${line(970,y+6,quoteClp(r.subtotal),`font-size="27" font-weight="700" text-anchor="end" fill="${dark}"`)}`}).join('');
 const bottom=520+shown.length*70+(more?40:0);
 const foot=footerLines(q.paymentText,52);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${QUOTE_WIDTH}" height="${QUOTE_HEIGHT}" viewBox="0 0 1080 1350" role="img" aria-label="Cotización de ImpresionArt3D" font-family="Georgia,serif">
 <rect width="1080" height="1350" fill="#fffaf5"/><rect x="40" y="40" width="1000" height="1270" rx="40" fill="none" stroke="${border}" stroke-width="3"/>
 ${line(540,150,'IMPRESIONART3D','font-size="56" font-weight="700" text-anchor="middle" letter-spacing="2" fill="'+dark+'"')}
 ${line(540,200,'Diseñamos lo que tu mente crea','font-size="26" font-style="italic" text-anchor="middle" fill="'+muted+'"')}
 <rect x="260" y="250" width="560" height="84" rx="42" fill="#eadbc8"/>${line(540,306,'COTIZACIÓN','font-size="46" font-weight="700" text-anchor="middle" letter-spacing="4" fill="'+dark+'"')}
 ${line(110,400,'Cliente: '+crop(q.customer,34),'font-size="28" font-weight="700" fill="'+dark+'"')}
 ${line(970,400,'Fecha: '+q.date,'font-size="24" text-anchor="end" fill="'+muted+'"')}
 <path d="M110 440 H970" stroke="${border}" stroke-width="2.5"/>
 ${rows}${more?line(110,bottom-12,'… y '+more+' producto(s) más','font-size="22" font-style="italic" fill="'+muted+'"'):''}
 <path d="M110 ${bottom} H970" stroke="${border}" stroke-width="2.5"/>
 ${q.rushFee?line(110,bottom+46,'Recargo de urgencia','font-size="24" fill="'+muted+'"')+line(970,bottom+46,quoteClp(q.rushFee),'font-size="26" text-anchor="end" fill="'+dark+'"'):''}
 <rect x="150" y="${bottom+70}" width="780" height="96" rx="48" fill="#eadbc8"/>${line(540,bottom+134,'TOTAL: '+quoteClp(q.total),'font-size="50" font-weight="700" text-anchor="middle" fill="'+dark+'"')}
 ${q.delivery?line(540,bottom+214,'Entrega estimada: '+localDate(q.delivery),'font-size="25" text-anchor="middle" fill="'+muted+'"'):''}
 ${q.notes?line(540,bottom+256,crop(q.notes,60),'font-size="21" font-style="italic" text-anchor="middle" fill="'+muted+'"'):''}
 ${line(540,1190,q.thanksText,'font-size="32" font-style="italic" text-anchor="middle" fill="'+dark+'"')}
 ${foot.map((l,i)=>line(540,1232+i*30,l,'font-size="22" text-anchor="middle" fill="'+muted+'"')).join('')}
</svg>`;
}
export function quoteSvg(data){
 if(data?.multi)return multiQuoteSvg(data);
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
 ${q.delivery?line(165,1063,(q.deliveryManual?'Fecha de entrega: ':'Entrega estimada: ')+crop(localDate(q.delivery),35),'fill="'+muted+'" font-family="sans-serif" font-size="19"'):''}
 <rect x="192" y="1111" width="696" height="99" rx="49" fill="url(#pill)"/>
 ${line(540,1178,'TOTAL: '+quoteClp(q.total),'text-anchor="middle" fill="'+dark+'" font-family="Georgia,serif" font-size="57" font-weight="bold"')}
 ${line(540,1239,crop(q.thanksText||DEFAULT_QUOTE_THANKS,48),'text-anchor="middle" fill="'+dark+'" font-family="cursive,Georgia,serif" font-size="32" font-style="italic"')}
 ${footerLines(q.paymentText||DEFAULT_QUOTE_PAYMENT).map((part,i)=>line(540,1272+i*33,part,'text-anchor="middle" fill="'+dark+'" font-family="cursive,Georgia,serif" font-size="30" font-style="italic"')).join('')}

 </svg>`;
}
export function quoteImageName(data){
 const slug=String(data.customer||'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,36).replace(/^-|-$/g,'')||'cliente';
 return 'Cotizacion_ImpresionArt3D_'+slug+'.png';
}
// Preparamos la imagen antes de que el usuario pulse Descargar / Compartir.
 // Así ambas acciones conservan el gesto directo del usuario, requisito de
 // varios navegadores (especialmente móviles) para descargas y Web Share.
export function downloadPreparedQuotePng(data,blob){
 if(!(blob instanceof Blob)||!blob.size)throw new Error('La imagen PNG todavía no está lista.');
 const url=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=url;anchor.download=quoteImageName(data);anchor.style.display='none';
 document.body.appendChild(anchor);
 try{anchor.click()}finally{anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 return blob;
}
export function sharePreparedQuotePng(data,blob){
 if(!(blob instanceof Blob)||!blob.size)throw new Error('La imagen PNG todavía no está lista.');
 if(typeof File==='undefined')return false;
 const file=new File([blob],quoteImageName(data),{type:'image/png'});
 if(typeof navigator==='undefined'||!navigator.share||!navigator.canShare?.({files:[file]}))return false;
 // El llamador debe invocarla inmediatamente desde el clic, sin await previo.
 return navigator.share({files:[file],title:'Cotización ImpresionArt3D',
  text:'Te compartimos tu cotización de ImpresionArt3D.'}).then(()=>true);
}
export async function quotePngBlob(data){
 const svg=quoteSvg(data);
 const svgUrl='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 const image=new Image();
 // La misma fuente que utiliza la vista previa; evita fallas del blob URL
 // cuando el navegador no permite cargar SVG como recurso de imagen.
 image.decoding='sync';
 await new Promise((resolve,reject)=>{
  image.onload=resolve;
  image.onerror=()=>reject(new Error('El navegador no pudo abrir la cotización como imagen. Prueba actualizar la página.'));
  image.src=svgUrl;
  if(image.complete&&image.naturalWidth>0)resolve();
 });
 const canvas=document.createElement('canvas');
 canvas.width=QUOTE_WIDTH;canvas.height=QUOTE_HEIGHT;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw new Error('Este navegador no permite generar PNG.');
 ctx.fillStyle='#fffaf5';ctx.fillRect(0,0,QUOTE_WIDTH,QUOTE_HEIGHT);
 try{ctx.drawImage(image,0,0,QUOTE_WIDTH,QUOTE_HEIGHT)}
 catch{throw new Error('No se pudo dibujar la cotización. Actualiza la página y vuelve a intentar.')}
 return await new Promise((resolve,reject)=>{
  try{canvas.toBlob(blob=>blob?.size?resolve(blob):reject(new Error('La conversión a PNG no produjo una imagen válida.')),'image/png')}
  catch{reject(new Error('El navegador bloqueó la conversión a PNG.'))}
 });
}
export async function downloadQuotePng(data){
 const blob=await quotePngBlob(data);
 return downloadPreparedQuotePng(data,blob);
}
export async function shareQuotePng(data){
 const blob=await quotePngBlob(data);
 return await sharePreparedQuotePng(data,blob);
}
