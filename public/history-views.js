// Historial de cambios (acotado en el servidor): qué cambió, sobre qué y cuándo.
const fmt=iso=>{const d=new Date(iso);return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(d)};
export const filterChanges=(log=[],{entity,ref,query=''}={})=>{
 const q=String(query).trim().toLowerCase();
 return (log||[]).filter(x=>(!entity||x.entity===entity)&&(ref===undefined||String(x.ref)===String(ref))
  &&(!q||[x.label,x.detail,x.ref,x.entity].join(' ').toLowerCase().includes(q)));
};
export function historyMarkup(log,{esc,limit=40,empty='Aún no hay cambios registrados.'}){
 const rows=(log||[]).slice(0,limit);
 if(!rows.length)return `<p class="home-empty">${esc(empty)}</p>`;
 return `<ul class="home-list history-list">${rows.map(x=>`<li><div><strong>${esc(x.label)}${x.ref!==''?` · ${esc(x.ref)}`:''}</strong>${x.detail?`<small>${esc(x.detail)}</small>`:''}</div><small>${esc(fmt(x.at))}</small></li>`).join('')}</ul>`;
}
