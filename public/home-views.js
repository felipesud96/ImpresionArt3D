// Inicio: solo tres bloques accionables (qué imprimir hoy, qué comprar, qué está atrasado).
import {isoDay} from './experience.js';
const OPEN=['Por hacer','Imprimiendo'],LIVE=['Por hacer','Imprimiendo','Impreso','Por entregar'];
const chileToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const diff=(day,today)=>day?Math.round((Date.parse(day+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000):Infinity;

export function homeBlocks(state,today=chileToday()){
 const sales=state.sales||[],products=new Map((state.products||[]).map(p=>[p.code,p]));
 const hoursOf=o=>(o.items?.length?o.items.reduce((a,i)=>a+(Number(products.get(i.code)?.hours)||0)*(Number(i.quantity)||0),0):(Number(products.get(o.code)?.hours)||0)*(Number(o.quantity)||0));
 const byDue=(a,b)=>diff(isoDay(a.delivery),today)-diff(isoDay(b.delivery),today)||a.row-b.row;
 const print=sales.filter(o=>OPEN.includes(o.status)).sort((a,b)=>(b.status==='Imprimiendo')-(a.status==='Imprimiendo')||byDue(a,b))
  .map(o=>({row:o.row,client:o.client,product:o.items?.length>1?o.items[0].product+' y '+(o.items.length-1)+' más':o.product,quantity:o.quantity,status:o.status,delivery:o.delivery||'',hours:Math.round(hoursOf(o)*10)/10}));
 const buy=(state.inventory||[]).filter(x=>x.status==='COMPRAR'||x.status==='STOCK BAJO').map(x=>({color:x.color,available:x.available,status:x.status}))
  .sort((a,b)=>(a.status==='COMPRAR'?0:1)-(b.status==='COMPRAR'?0:1)||a.available-b.available);
 const late=[];
 for(const o of sales){
  if(!LIVE.includes(o.status))continue;
  const d=diff(isoDay(o.delivery),today);
  if(d<0)late.push({row:o.row,client:o.client,product:o.product,reason:`Entrega vencida hace ${-d} día${d===-1?'':'s'}`,days:-d});
  else if(o.status==='Por entregar'&&o.payment!=='Pagado'&&o.balance!==0)late.push({row:o.row,client:o.client,product:o.product,reason:'Listo para entregar y sin pago completo',days:0});
 }
 late.sort((a,b)=>b.days-a.days);
 return {print,buy,late,printHours:Math.round(print.reduce((a,x)=>a+x.hours,0)*10)/10};
}

export function homeMarkup(state,{esc,icon,amount,dot}){
 const b=homeBlocks(state);
 const empty=t=>`<p class="home-empty">${t}</p>`;
 const printRows=b.print.slice(0,6).map(x=>`<li><div><strong>${esc(x.product)} × ${amount(x.quantity)}</strong><small>${esc(x.client||'Sin cliente')}${x.delivery?' · entrega '+esc(x.delivery):''}${x.hours?' · '+x.hours+' h':''}</small></div><span class="pill ${x.status==='Imprimiendo'?'blue':'warn'}">${esc(x.status)}</span></li>`).join('');
 const buyRows=b.buy.slice(0,6).map(x=>`<li><div>${dot?dot(x.color):''}<strong>${esc(x.color)}</strong><small>${amount(x.available)} g libres · ${esc(x.status==='COMPRAR'?'comprar ya':'stock bajo')}</small></div><button class="button small primary" data-action="new-purchase" data-color="${esc(x.color)}" data-category="Filamento">Comprar</button></li>`).join('');
 const lateRows=b.late.slice(0,6).map(x=>`<li><div><strong>${esc(x.product)}</strong><small>${esc(x.client||'Sin cliente')} · ${esc(x.reason)}</small></div><a class="button small light" href="#pedidos">Ver</a></li>`).join('');
 const more=(n,href)=>n>6?`<a class="section-link" href="${href}">y ${n-6} más ${icon('chevron')}</a>`:'';
 return `<div class="home-blocks">
 <section class="card panel-pad home-block"><div class="section-head"><div><h2>Qué imprimir hoy</h2><p class="subtle-note">${b.print.length?`${b.print.length} pedido${b.print.length===1?'':'s'} · ${b.printHours} h de impresión`:'Sin pedidos en cola'}</p></div><a class="section-link" href="#produccion">Producción ${icon('chevron')}</a></div>${b.print.length?`<ul class="home-list">${printRows}</ul>${more(b.print.length,'#produccion')}`:empty('No hay nada pendiente de imprimir. Buen momento para cotizar o crear productos.')}</section>
 <section class="card panel-pad home-block"><div class="section-head"><div><h2>Qué comprar</h2><p class="subtle-note">${b.buy.length?`${b.buy.length} color${b.buy.length===1?'':'es'} con poco stock`:'Stock en orden'}</p></div><a class="section-link" href="#inventario">Stock ${icon('chevron')}</a></div>${b.buy.length?`<ul class="home-list">${buyRows}</ul>${more(b.buy.length,'#inventario')}`:empty('Todos los filamentos tienen stock suficiente.')}</section>
 <section class="card panel-pad home-block"><div class="section-head"><div><h2>Qué está atrasado</h2><p class="subtle-note">${b.late.length?`${b.late.length} pedido${b.late.length===1?'':'s'} requieren atención`:'Todo al día'}</p></div><a class="section-link" href="#pedidos">Pedidos ${icon('chevron')}</a></div>${b.late.length?`<ul class="home-list">${lateRows}</ul>${more(b.late.length,'#pedidos')}`:empty('No hay entregas vencidas ni cobros pendientes por entregar.')}</section>
 </div>`;
}
