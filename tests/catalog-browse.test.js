import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {browseCatalog,compactCatalog,productDetail} from '../public/catalog.js';
import {normalizeCategory,withCategories} from '../server/categories.js';

const products=Array.from({length:30},(_,i)=>({
 code:'ITEM-'+String(i+1).padStart(2,'0'),name:'Producto '+String(i+1).padStart(2,'0'),
 price:2000+i*100,unitCost:500+i*10,grams:20,category:i<15?'Navidad':i<20?'Juguetes':'Sin categoría',
 colors:[{color:'Blanco',grams:20}],isVariant:false,baseCode:'ITEM-'+String(i+1).padStart(2,'0')
}));
const esc=s=>String(s??'').replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
const h={pageHead:(a,b,c='')=>a+b+c,icon:()=>'',esc,clp:v=>'$'+Math.round(v).toLocaleString('es-CL'),amount:v=>String(v),favorites:[]};

test('Catálogo paginado: muestra solo 12 productos sin scroll infinito',()=>{
 const m=browseCatalog({products,catalogCategories:[]},{page:1});
 assert.equal(m.total,30);assert.equal(m.items.length,12);assert.equal(m.pageCount,3);
 assert.equal(browseCatalog({products},{page:3}).items.length,6);
 assert.equal(browseCatalog({products},{page:900}).page,3);
 const html=compactCatalog({products,catalogCategories:[]},{...h,page:1});
 assert.equal((html.match(/class="catalog-tile"/g)||[]).length,12);
 assert.ok(html.includes('Siguiente'));
});

test('Filtra por categoría y busca variantes sin mostrar un SKU por tarjeta',()=>{
 const variant={code:'ITEM-01-V01',baseCode:'ITEM-01',isVariant:true,name:'Blanco y dorado',variantLabel:'Blanco + Dorado',price:3000,unitCost:1200};
 const state={products:[...products,variant],catalogCategories:['Navidad','Juguetes','Templos','Iglesia']};
 const christmas=browseCatalog(state,{category:'Navidad',page:1});
 assert.equal(christmas.total,15);
 assert.equal(christmas.pageCount,2);
 assert.equal(browseCatalog(state,{category:'Juguetes'}).total,5);
 assert.equal(browseCatalog(state,{category:'Templos'}).total,0);
 const searched=browseCatalog(state,{query:'blanco + dorado'});
 assert.equal(searched.total,1);
 assert.equal(searched.items[0].code,'ITEM-01');
 assert.equal(browseCatalog(state,{query:'producto 01',favorites:['ITEM-02']}).total,1);
});

test('Ficha detalla colores, gramos, costos, variantes y clasificación',()=>{
 const state={products:[products[0],{...products[0],code:'ITEM-01-V01',baseCode:'ITEM-01',
   isVariant:true,variantLabel:'Blanco + Dorado',price:3200,unitCost:750,grams:20}]};
 const html=productDetail(state,'ITEM-01',h);
 assert.ok(html.includes('Blanco + Dorado'));
 assert.ok(html.includes('Costo CLP'));
 assert.ok(html.includes('catalogDetailCategory'));
 assert.ok(html.includes('Guardar'));
 assert.ok(html.includes('Cotizar'));
});

test('Persistencia de categorías hereda del producto base y admite valores personalizados',()=>{
 assert.equal(normalizeCategory('  navidad  '),'Navidad');
 assert.equal(normalizeCategory('  Cosas   del hogar  '),'Cosas del hogar');
 assert.equal(normalizeCategory('Sin categoría'),'');
 assert.throws(()=>normalizeCategory('X'.repeat(60)),/categoría/i);
 const state={products:[{...products[0],category:undefined},{code:'ITEM-01-V01',baseCode:'ITEM-01',isVariant:true}],features:{}};
 const applied=withCategories(state,{enabled:true,entries:[{code:'ITEM-01',category:'Iglesia'}]});
 assert.equal(applied.products[0].category,'Iglesia');
 assert.equal(applied.products[1].category,'Iglesia');
 assert.equal(applied.features.categories,true);
});

test('API demo guarda categorías por producto y no comparte datos entre sesiones',async t=>{
 const port=19700+Math.floor(Math.random()*1300);
 const server=spawn(process.execPath,['server/index.js'],{
  cwd:new URL('../',import.meta.url).pathname,
  env:{...process.env,DEMO_MODE:'true',PORT:String(port)},stdio:'pipe'});
 t.after(()=>server.kill('SIGTERM'));
 const root='http://127.0.0.1:'+port;
 let ready=false;
 for(let i=0;i<50;i++){try{const r=await fetch(root+'/api/health');if(r.ok){ready=true;break}}catch{}await wait(90)}
 assert.ok(ready,'servidor demo inició');
 const auth=await fetch(root+'/api/session');
 const cookie=auth.headers.get('set-cookie').split(';')[0],session=await auth.json();
 const call=async(path,method='GET',data)=>{
  const r=await fetch(root+path,{method,headers:{cookie,'X-CSRF-Token':session.csrf,...(data?{'Content-Type':'application/json'}:{})},
   body:data?JSON.stringify(data):undefined});
  return {status:r.status,data:await r.json()};
 };
 const initial=(await call('/api/state')).data;
 const p=initial.products.find(x=>!x.isVariant);
 assert.ok(p,'hay un producto en demo');
 assert.equal(p.category,'Sin categoría');
 const result=await call('/api/categories/products/'+encodeURIComponent(p.code),'PATCH',{category:'Navidad'});
 assert.equal(result.status,200,JSON.stringify(result.data));
 const updated=(await call('/api/state')).data;
 assert.equal(updated.products.find(x=>x.code===p.code).category,'Navidad');
 assert.equal(browseCatalog(updated,{category:'Navidad'}).items.some(x=>x.code===p.code),true);
 const custom=await call('/api/categories/products/'+encodeURIComponent(p.code),'PATCH',{category:'Artículos especiales'});
 assert.equal(custom.status,200);
 assert.ok((await call('/api/state')).data.catalogCategories.includes('Artículos especiales'));
 const invalid=await call('/api/categories/products/'+encodeURIComponent(p.code),'PATCH',{category:'Z'.repeat(51)});
 assert.equal(invalid.status,400);
 const other=await fetch(root+'/api/session');
 const otherCookie=other.headers.get('set-cookie').split(';')[0];
 const stranger=await fetch(root+'/api/state',{headers:{cookie:otherCookie}}).then(r=>r.json());
 assert.equal(stranger.products.find(x=>x.code===p.code).category,'Sin categoría');
});
