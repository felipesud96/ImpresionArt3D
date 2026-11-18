import {publicProductControls} from './phase3-views.js';
// Catálogo compacto y paginado. Categorías guardadas por producto base.
export const MAIN_CATEGORIES=['Navidad','Juguetes','Templos','Iglesia','Decoración','Otros'];
const PAGESIZE=12;
// Diferencia comercial referencial: venta menos fabricación, sin IVA ni gastos no asignados.
export function estimatedUnitGain(product){
 const sale=Number(product?.price),cost=Number(product?.unitCost);
 return Number.isFinite(sale)&&sale>0&&Number.isFinite(cost)&&cost>0?sale-cost:null;
}
const normalize=v=>String(v||'').toLocaleLowerCase('es-CL').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export function browseCatalog(state,{query='',category='Todas',page=1,pageSize=PAGESIZE,favorites=[]}={}){
 const all=(state.products||[]).filter(p=>!p.isVariant&&p.active!==false&&!p.archivedAt);
 const used=[...new Set(all.map(p=>p.category||'Sin categoría'))];
 const cats=[...new Set([...MAIN_CATEGORIES,...(state.catalogCategories||[]),...used])]
   .filter(c=>c&&c!=='Todas'&&c!=='Sin categoría');
 if(used.includes('Sin categoría'))cats.push('Sin categoría');
 const needle=normalize(query.trim()),favoritesSet=new Set(favorites);
 const textOf=p=>[p.name,p.code,p.category,...(state.products||[]).filter(x=>x.isVariant&&x.baseCode===p.code).map(v=>[v.variantLabel,v.code].join(' '))].join(' ');
 const filtered=all.filter(p=>(category==='Todas'||(p.category||'Sin categoría')===category)&&normalize(textOf(p)).includes(needle))
  .sort((a,b)=>Number(favoritesSet.has(b.code))-Number(favoritesSet.has(a.code))||a.name.localeCompare(b.name,'es'));
 const safeSize=Math.min(48,Math.max(1,Number(pageSize)||PAGESIZE)),pageCount=Math.max(1,Math.ceil(filtered.length/safeSize));
 const current=Math.min(pageCount,Math.max(1,Math.trunc(Number(page)||1)));
 const from=(current-1)*safeSize;
 return {items:filtered.slice(from,from+safeSize),total:filtered.length,from,to:Math.min(from+safeSize,filtered.length),
  page:current,pageCount,pageSize:safeSize,allCount:all.length,
  categories:[{name:'Todas',count:all.length},...cats.map(name=>({name,count:all.filter(x=>(x.category||'Sin categoría')===name).length}))]};
}
export function compactCatalog(state,h){
 const {pageHead,icon,esc,clp,search='',category='Todas',page=1,favorites=[]}=h;
 const result=browseCatalog(state,{query:search,category,page,favorites});
 const sizes=p=>(state.products||[]).filter(v=>v.sizeVariantGroup&&(v.code===p.code||(v.isVariant&&v.baseCode===p.code))).sort((a,b)=>a.sizeCm-b.sizeCm);
 const image=p=>p.imageUrl?`<img loading="lazy" decoding="async" src="${esc(p.imageUrl)}" alt="" />`:`<div class="catalog-mini-noimage">${icon('package')}</div>`;
 const archiveCount=(state.products||[]).filter(p=>!p.isVariant&&p.archivedAt).length;
 return `${pageHead('Mis productos','Busca por nombre o categoría. Toca un producto para ver sus detalles.',`${state.dataBackend==='postgres'?`<button class="button" data-action="show-archived">Eliminados (${archiveCount})</button>`:''}${state.dataBackend==='postgres'?`<button class="button" data-action="group-size-wizard">${icon('layers')} Agrupar productos por tamaño</button>`:''}<button class="button primary" data-action="new-product">${icon('plus')} Nuevo producto</button>`)}
 <section id="catalogBrowse" class="compact-catalog" aria-label="Catálogo de productos">
  <div class="catalog-browser-tools">
   <label class="catalog-search-label">${icon('search')}<input id="searchInput" type="search" autocomplete="off" placeholder="Buscar producto, código o variante…" value="${esc(search)}" aria-label="Buscar en el catálogo"></label>
   <span class="catalog-total">${result.total} de ${result.allCount} productos</span>
  </div>
  <div class="catalog-category-chips" role="group" aria-label="Filtrar productos por categoría">
   ${result.categories.map(c=>`<button type="button" class="category-chip ${c.name===category?'selected':''}" data-catalog-category="${esc(c.name)}" aria-pressed="${c.name===category?'true':'false'}">${esc(c.name)} <span>${c.count}</span></button>`).join('')}
  </div>
  <div class="compact-catalog-grid">
   ${result.items.map(p=>`<article class="catalog-tile">
    <button class="catalog-tile-open" data-action="catalog-detail" data-code="${esc(p.code)}" aria-label="Abrir ficha de ${esc(p.name)}">
      <span class="catalog-tile-image">${image(p)}</span>
      <span class="catalog-tile-text">
       <span class="catalog-tile-name" title="${esc(p.name)}">${esc(p.name)}</span>
        <span class="catalog-tile-price">${p.sizeVariantGroup?'Desde '+clp(Math.min(...sizes(p).map(v=>v.price))):clp(p.price)}</span>
        ${p.sizeVariantGroup?`<span class="catalog-tile-category">${sizes(p).length} tamaños · ${sizes(p).map(v=>esc(v.variantLabel)).join(' · ')}</span>`:''}
       <span class="catalog-tile-cost">Costo ${p.unitCost>0?clp(p.unitCost):'sin cálculo'}</span>
       <span class="catalog-tile-gain ${estimatedUnitGain(p)!==null&&estimatedUnitGain(p)<0?'negative':''}">Ganancia est. ${estimatedUnitGain(p)===null?'sin cálculo':clp(estimatedUnitGain(p))}</span>
       <span class="catalog-tile-category">${esc(p.category||'Sin categoría')}</span>
      </span>
    </button>
    <button type="button" class="catalog-tile-favorite ${favorites.includes(p.code)?'active':''}" data-action="toggle-favorite" data-code="${esc(p.code)}" aria-label="${favorites.includes(p.code)?'Quitar de favoritos':'Agregar a favoritos'}">${favorites.includes(p.code)?'★':'☆'}</button>
   </article>`).join('')}
  </div>
  ${result.total?'':`<div class="card catalog-empty"><strong>No encontramos productos.</strong><p>Prueba otro nombre o elige «Todas». Si aún no clasificaste tus productos, están en «Sin categoría».</p></div>`}
  ${result.pageCount>1?`<nav class="catalog-pagination" aria-label="Páginas del catálogo">
    <button type="button" class="button" data-catalog-page="${result.page-1}" ${result.page===1?'disabled':''}>${icon('chevron')} Anterior</button>
    <span>Mostrando ${result.from+1}–${result.to} de ${result.total} · Página ${result.page} de ${result.pageCount}</span>
    <button type="button" class="button primary" data-catalog-page="${result.page+1}" ${result.page===result.pageCount?'disabled':''}>Siguiente ${icon('chevron')}</button>
   </nav>`:''}
 </section>`;
}
export function productDetail(state,code,h){
 const {esc,clp,amount,icon,favorites=[]}=h;
 const p=(state.products||[]).find(v=>v.code===code&&!v.isVariant);
 if(!p)return '<p>Producto no encontrado. Actualiza el catálogo.</p>';
 const archived=Boolean(p.archivedAt);
 const variants=(state.products||[]).filter(v=>v.code===p.code||(v.isVariant&&v.baseCode===p.code)).sort((a,b)=>p.sizeVariantGroup?Number(a.sizeCm||0)-Number(b.sizeCm||0):Number(a.row)-Number(b.row));
 const image=p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="Foto de ${esc(p.name)}" loading="lazy">`:`<span class="catalog-detail-placeholder">${icon('package')}<small>Sin fotografía</small></span>`;
 const categories=[...new Set([...MAIN_CATEGORIES,...(state.catalogCategories||[])])];
 const colors=v=>(v.colors||[]).filter(x=>x.color&&x.grams>0).map(x=>`<span class="catalog-detail-color">${esc(x.color)} · ${amount(x.grams)} g</span>`).join('');
 return `<section class="catalog-detail-view">
   ${publicProductControls(state,p,{esc})}
   ${archived?'<div class="settings-note">Este producto está eliminado del catálogo, pero sus pedidos anteriores siguen guardados. Puedes restaurarlo.</div>':''}
   <div class="catalog-detail-hero"><div class="catalog-detail-image">${image}</div>
    <div class="catalog-detail-information">
      <span class="catalog-detail-kicker">${esc(p.code)} · ${esc(p.category||'Sin categoría')}</span>
       <h3>${esc(p.name)}</h3><p>${p.sizeVariantGroup?`${variants.length} tamaños disponibles · ${variants.map(v=>esc(v.variantLabel)).join(', ')}`:esc(p.dimensions||'Sin medidas registradas')}</p>
       <div class="catalog-detail-price">${p.sizeVariantGroup?'Desde '+clp(Math.min(...variants.map(v=>v.price))):clp(p.price)} <small>${p.sizeVariantGroup?'precio según tamaño':'precio de venta'}</small></div>
      <div class="catalog-detail-cost">Costo fabricación: <strong>${p.unitCost>0?clp(p.unitCost):'Sin cálculo'}</strong> / unidad</div>
      ${p.optionalSupply?.code?`<div class="catalog-detail-cost">Extra opcional: <strong>${esc(p.optionalSupply.label)}</strong> · +${clp(p.optionalSupply.pricePerSelection)} por unidad con extra</div>`:''}
      <div class="catalog-detail-gain ${estimatedUnitGain(p)!==null&&estimatedUnitGain(p)<0?'negative':''}">Ganancia estimada: <strong>${estimatedUnitGain(p)===null?'Sin cálculo':clp(estimatedUnitGain(p))}</strong> / unidad</div>
       ${archived?'':`<button type="button" class="button small" data-detail-action="toggle-favorite" data-code="${esc(p.code)}">${favorites.includes(p.code)?'★ Quitar favorito':'☆ Marcar favorito'}</button>`}
    </div>
   </div>
   <div class="catalog-detail-section" ${archived?'hidden':''}>
    <h4>Organización del catálogo</h4>
    <label class="catalog-detail-category-field" for="catalogDetailCategory">Categoría del producto</label>
    <div class="catalog-detail-category-editor">
      <input id="catalogDetailCategory" name="catalogCategory" type="text" maxlength="50" list="catalogCategoryOptions" placeholder="Ej. Navidad, Juguetes, Templos…" value="${esc(p.category==='Sin categoría'?'':p.category||'')}">
      <datalist id="catalogCategoryOptions">${categories.map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist>
      <button type="button" class="button primary" id="catalogSaveCategory">${icon('check')} Guardar</button>
    </div>
    <p class="catalog-detail-help">Elige una categoría o escribe una nueva. Se aplicará a todas las variantes de este producto. Si la dejas vacía, quedará en «Sin categoría».</p>
   </div>
   <div class="catalog-detail-section">
 <h4>Datos de personalización</h4>
 ${(p.personalizationFields||[]).length?`<div class="catalog-customization-chips">${p.personalizationFields.map(field=>`<span class="catalog-detail-color">${esc(field.label)}${field.required?' · obligatorio':''}</span>`).join('')}</div>`:'<p class="catalog-detail-help">Sin campos adicionales; puedes agregarlos desde «Editar producto».</p>'}
 ${p.optionalSupply?.code?'<p class="catalog-detail-help">Los extras con precio y consumo de insumos se calculan por separado en el pedido.</p>':''}
 </div>
   <div class="catalog-detail-section">
    <h4>Colores que puede elegir el cliente</h4>
    <div class="catalog-detail-colors">${p.allowedColors?.length
     ?p.allowedColors.map(c=>`<span class="catalog-detail-color">${esc(c)}</span>`).join('')
     :'<span class="muted">Todos los colores del inventario (sin restricción)</span>'}</div>
    <p class="catalog-detail-help">La receta define los gramos de cada parte; los colores disponibles indican en cuáles puede fabricarse. Se cambian en «Editar producto».</p>
   </div>
   <div class="catalog-detail-section">
    <div class="catalog-detail-section-heading"><h4>Tamaños y variantes (${variants.length})</h4>
    ${archived?'':`<button class="button small" type="button" data-detail-action="new-variant" data-code="${esc(p.code)}">${icon('plus')} ${p.sizeVariantGroup?'Nuevo tamaño':'Variante'}</button>`}</div>
    <div class="catalog-detail-variants">
      ${variants.map(v=>`<article class="catalog-detail-variant">
        <div class="catalog-detail-variant-heading"><strong>${esc(v.variantLabel||'Principal · colores a elección')}</strong><span>${amount(v.grams)} g</span></div>
         ${p.sizeVariantGroup?`<div class="catalog-size-specs">
           ${v.imageUrl?`<img src="${esc(v.imageUrl)}" alt="Foto de ${esc(p.name)} · ${esc(v.variantLabel)}" loading="lazy">`:''}
           <div><span>Medidas: ${esc(v.dimensions||v.variantLabel||'Sin medidas')}</span><span>Impresión: ${amount(v.hours)} h</span><span>Código: ${esc(v.code)}</span></div>
          </div>`:''}
        <div class="catalog-detail-colors">${colors(v)}</div>
        <div class="catalog-detail-variant-prices">
          <span>Venta <strong>${clp(v.price)}</strong></span>
          <span>Costo CLP <strong>${v.unitCost>0?clp(v.unitCost):'Sin cálculo'}</strong></span>
          <span class="${estimatedUnitGain(v)!==null&&estimatedUnitGain(v)<0?'negative':'catalog-gain-positive'}">Ganancia estimada <strong>${estimatedUnitGain(v)===null?'Sin cálculo':clp(estimatedUnitGain(v))}</strong></span>
        </div>
        <div class="catalog-detail-variant-actions">
          ${archived?'':`<button class="button small primary" type="button" data-detail-action="quick-product-order" data-code="${esc(v.code)}">Pedido</button>
          <button class="button small" type="button" data-detail-action="quick-product-quote" data-code="${esc(v.code)}">Cotizar</button>
           ${v.isVariant?`<button class="button small" type="button" data-detail-action="edit-variant" data-code="${esc(v.code)}">${p.sizeVariantGroup?'Editar tamaño':'Editar variante'}</button>`:p.sizeVariantGroup?`<button class="button small" type="button" data-detail-action="edit-product" data-row="${v.row}">Editar tamaño</button>`:''}`}
        </div>
      </article>`).join('')}
    </div>
   </div>
   <div class="catalog-detail-footer">
    ${archived
      ?`<button class="button primary" type="button" data-detail-action="restore-product" data-row="${p.row}">Restaurar producto</button>`
      :`<button class="button" type="button" data-detail-action="edit-product" data-row="${p.row}">Editar producto</button>
       <button class="button" type="button" data-detail-action="share-product" data-code="${esc(p.code)}">Compartir</button>
        ${state.dataBackend==='postgres'?`<button class="button" type="button" data-detail-action="group-existing-size" data-code="${esc(p.code)}">Agrupar otro producto por tamaño</button>`:''}
       ${state.dataBackend==='postgres'?`<button class="button danger" type="button" data-detail-action="archive-product" data-row="${p.row}">Eliminar producto</button>`:''}`}
   </div>
   <p class="catalog-cost-note">${state.dataBackend==='postgres'?'Los costos se calculan desde materiales y electricidad registrados en la base de datos.':'Los costos de fabricación provienen de tu Catálogo en Google Sheets.'} Ganancia estimada = precio de venta menos costo de fabricación por unidad. No es utilidad neta: si el cliente cambia el color, el costo puede variar; no se han descontado IVA, empaques, diezmo ni otros gastos no asignados.</p>
 </section>`;
}
