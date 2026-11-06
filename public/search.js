export function searchResults(items,query,helpers){
 const {esc,icon}=helpers,q=String(query||'').trim().toLocaleLowerCase('es-CL');
 if(!q)return `<div class="search-placeholder">${icon('search')} Busca pedidos, productos, clientes y materiales.</div>`;
 const parts=q.split(/\s+/);
 const matches=(items||[]).filter(x=>parts.every(v=>[x.label,x.detail,x.type,x.query].join(' ').toLocaleLowerCase('es-CL').includes(v))).slice(0,18);
 return matches.length?matches.map(x=>`<button type="button" class="universal-result" data-search-go="${esc(x.route)}" data-search-term="${esc(x.query||x.label)}">
 <span class="universal-result-type">${esc(x.type)}</span><span><strong>${esc(x.label)}</strong><small>${esc(x.detail)}</small></span>${icon('chevron')}</button>`).join(''):'<div class="search-placeholder">No encontramos coincidencias.</div>';
}
