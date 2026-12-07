// Comprobante comercial de ImpresionArt3D. No es un documento tributario.
export const receiptMoney=value=>'$'+Math.round(Number(value)||0).toLocaleString('es-CL');
const escapeXml=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const crop=(value,max)=>{const s=String(value??'');return escapeXml(s.length>max?s.slice(0,max-1)+'…':s)};
export function saleReceiptSvg(data){
 const items=(data.items||[]).slice(0,12),height=Math.max(1320,1040+items.length*76);
 const rows=items.map((item,i)=>`<g>
  ${i?'<path d="M135 '+(632+i*76)+' H945" stroke="#e6d8c9" stroke-width="2"/>':''}
  <text x="145" y="${680+i*76}" fill="#514437" font-family="Arial,sans-serif" font-size="27" font-weight="600">${crop(item.name,36)}</text>
  <text x="145" y="${712+i*76}" fill="#8a7866" font-family="Arial,sans-serif" font-size="21">${Number(item.quantity)||0} un. × ${receiptMoney(item.unitPrice)}</text>
  <text x="930" y="${692+i*76}" text-anchor="end" fill="#514437" font-family="Arial,sans-serif" font-size="27" font-weight="600">${receiptMoney(item.subtotal)}</text>
 </g>`).join('');
 const detailsTop=620+items.length*76;
 const paid=Number(data.paidAmount)||0,balance=Math.max(0,Number(data.total||0)-paid);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" viewBox="0 0 1080 ${height}" role="img" aria-label="Comprobante de venta ImpresionArt3D">
 <defs><linearGradient id="paper" x2="1" y2="1"><stop stop-color="#fffaf5"/><stop offset="1" stop-color="#f5ede4"/></linearGradient><linearGradient id="accent"><stop stop-color="#e8d6c3"/><stop offset=".5" stop-color="#f3e7da"/><stop offset="1" stop-color="#e8d6c3"/></linearGradient></defs>
 <rect width="1080" height="${height}" fill="url(#paper)"/><rect x="32" y="32" width="1016" height="${height-64}" rx="38" fill="none" stroke="#cbb69f" stroke-width="3"/>
 <path d="M80 90 Q540 20 1000 90" fill="none" stroke="#d7c3ae" stroke-width="2"/>
 <circle cx="540" cy="170" r="67" fill="#fffdf9" stroke="#b9a18a" stroke-width="3"/>
 <g transform="translate(493 132)" fill="none" stroke="#76624f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="30" width="94" height="48" rx="7"/><path d="M12 30V5h70v25M24 52h46M24 65h46M70 5V-9H24V5"/></g>
 <text x="540" y="290" text-anchor="middle" fill="#514437" font-family="Georgia,serif" font-size="56" font-weight="bold" letter-spacing="1">IMPRESIONART3D</text>
 <text x="540" y="333" text-anchor="middle" fill="#927e69" font-family="Georgia,serif" font-size="27" font-style="italic">Diseñamos lo que tu mente crea</text>
 <rect x="180" y="375" width="720" height="92" rx="46" fill="url(#accent)"/>
 <text x="540" y="438" text-anchor="middle" fill="#514437" font-family="Georgia,serif" font-size="53" font-weight="bold" letter-spacing="3">COMPROBANTE DE VENTA</text>
 <text x="125" y="535" fill="#887663" font-family="Arial,sans-serif" font-size="25">N.º ${crop(data.folio,24)}</text>
 <text x="950" y="535" text-anchor="end" fill="#887663" font-family="Arial,sans-serif" font-size="25">Fecha: ${crop(data.date,20)}</text>
 <text x="125" y="584" fill="#514437" font-family="Arial,sans-serif" font-size="27" font-weight="600">Cliente: ${crop(data.customer||'Cliente',38)}</text>
 ${rows}
 <path d="M125 ${detailsTop} H955" stroke="#cbb69f" stroke-width="2"/>
 <text x="145" y="${detailsTop+54}" fill="#76624f" font-family="Arial,sans-serif" font-size="25">Subtotal</text>
 <text x="930" y="${detailsTop+54}" text-anchor="end" fill="#514437" font-family="Arial,sans-serif" font-size="26">${receiptMoney(data.subtotal)}</text>
 ${Number(data.rushFee)>0?`<text x="145" y="${detailsTop+100}" fill="#76624f" font-family="Arial,sans-serif" font-size="25">Recargo de urgencia</text><text x="930" y="${detailsTop+100}" text-anchor="end" fill="#514437" font-family="Arial,sans-serif" font-size="26">${receiptMoney(data.rushFee)}</text>`:''}
 <rect x="150" y="${detailsTop+126}" width="780" height="94" rx="45" fill="url(#accent)"/>
 <text x="540" y="${detailsTop+188}" text-anchor="middle" fill="#514437" font-family="Georgia,serif" font-size="49" font-weight="bold">TOTAL: ${receiptMoney(data.total)}</text>
 <text x="145" y="${detailsTop+274}" fill="#76624f" font-family="Arial,sans-serif" font-size="25">Abonos registrados</text>
 <text x="930" y="${detailsTop+274}" text-anchor="end" fill="#514437" font-family="Arial,sans-serif" font-size="26">${data.paidUnknown?'Por conciliar':receiptMoney(paid)}</text>
 <text x="145" y="${detailsTop+322}" fill="#76624f" font-family="Arial,sans-serif" font-size="25" font-weight="600">Saldo pendiente</text>
 <text x="930" y="${detailsTop+322}" text-anchor="end" fill="#514437" font-family="Arial,sans-serif" font-size="28" font-weight="bold">${data.paidUnknown?'Por conciliar':receiptMoney(balance)}</text>
 <text x="540" y="${detailsTop+402}" text-anchor="middle" fill="#76624f" font-family="Georgia,serif" font-size="29" font-style="italic">¡Muchas gracias por tu compra!</text>
 <text x="540" y="${detailsTop+446}" text-anchor="middle" fill="#9a8876" font-family="Arial,sans-serif" font-size="20">Comprobante comercial · No válido como boleta tributaria</text>
 </svg>`;
}
export function saleReceiptName(data){return 'Comprobante_ImpresionArt3D_'+String(data.folio||'venta').replace(/[^a-zA-Z0-9_-]/g,'_')+'.png'}
export async function saleReceiptPng(data){
 const source='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(saleReceiptSvg(data)),img=new Image();
 await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('No se pudo preparar el comprobante.'));img.src=source;if(img.complete&&img.naturalWidth)resolve()});
 const height=Number(img.naturalHeight)||1400,canvas=document.createElement('canvas');canvas.width=1080;canvas.height=height;
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Este navegador no permite generar PNG.');
 ctx.fillStyle='#fffaf5';ctx.fillRect(0,0,1080,height);ctx.drawImage(img,0,0,1080,height);
 return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?.size?resolve(blob):reject(new Error('No se pudo crear la imagen PNG.')),'image/png'));
}
export function downloadSaleReceipt(data,blob){
 if(!(blob instanceof Blob)||!blob.size)throw new Error('La imagen todavía no está lista.');
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=saleReceiptName(data);a.style.display='none';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function shareSaleReceipt(data,blob){
 if(!(blob instanceof Blob)||!blob.size||typeof File==='undefined'||!navigator.share)return false;
 const file=new File([blob],saleReceiptName(data),{type:'image/png'});
 if(!navigator.canShare?.({files:[file]}))return false;
 return navigator.share({files:[file],title:'Comprobante ImpresionArt3D',text:'Te compartimos el comprobante de tu compra en ImpresionArt3D.'});
}
