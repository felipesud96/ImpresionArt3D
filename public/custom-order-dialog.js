// Diálogo «Personalizar y pedir» del catálogo público. Dibuja el nombre en el navegador del cliente,
// consulta el precio y los plazos al servidor y envía una solicitud que el administrador aprueba.
const money=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(Number(n)||0);
const fmtDate=iso=>{const [y,m,d]=String(iso).split('-').map(Number);return new Intl.DateTimeFormat('es-CL',{weekday:'long',day:'numeric',month:'long'}).format(new Date(Date.UTC(y,m-1,d,12)))};
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(v!==false&&v!==null&&v!==undefined)n.setAttribute(k,v===true?'':v)}n.append(...kids.flat().filter(x=>x!==null&&x!==undefined));return n};
const field=(label,control,hint)=>el('label',{class:'co-field'},el('span',{text:label}),control,hint?el('small',{text:hint}):null);
const post=async(url,data)=>{
  const r=await fetch(url,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'No se pudo completar la solicitud.');return j;
};
import {loadNameFont,DEFAULT_FONT} from './name-fonts.js';
let engine=null;
async function loadEngine(){if(!engine)engine=await import('./name-relief.js')}

export function openCustomOrder(product,variant,{phone=''}={}){
  const cfg=product.custom,dlg=el('dialog',{class:'co-dialog','aria-label':'Personalizar '+product.name});
  const state={quote:null,tier:'normal',active:null};
  const MAX_ROWS=10;
  const rows=[],list=el('div',{class:'co-rows'});
  const addBtn=el('button',{type:'button',class:'co-link',text:'+ Agregar otro nombre'});
  const boleta=el('select',{},el('option',{value:'No',text:'Comprobante simple (sin IVA)'}),el('option',{value:'Sí',text:'Boleta con IVA incluido'}));
  const who=el('input',{type:'text',maxlength:'80',autocomplete:'name',required:true,placeholder:'Tu nombre'});
  const tel=el('input',{type:'tel',maxlength:'20',autocomplete:'tel',required:true,placeholder:'+56 9 1234 5678'});
  const preview=el('div',{class:'co-preview','aria-live':'polite'},el('p',{class:'co-muted',text:'Escribe un nombre para ver cómo queda.'}));
  const msg=el('p',{class:'co-msg',role:'status','aria-live':'polite'});
  const options=el('div',{class:'co-options',role:'radiogroup','aria-label':'Plazo de entrega'});
  const summary=el('div',{class:'co-summary'});
  const send=el('button',{type:'submit',class:'ask',text:'Enviar solicitud',disabled:true});
  const close=()=>{dlg.close();dlg.remove()};
  const form=el('form',{class:'co-form',novalidate:true},
    el('div',{class:'co-head'},el('div',{},el('h2',{text:product.name}),el('p',{class:'co-muted',text:(variant.label&&variant.label!=='Principal'?variant.label+' · ':'')+'Hecho a tu medida'})),
      el('button',{type:'button',class:'co-x','aria-label':'Cerrar',text:'×'})),
    el('div',{class:'co-grid'},
      el('div',{class:'co-col'},el('p',{class:'co-muted',text:(cfg.fieldLabel||'Nombre')+' de cada pieza: hasta 30 letras. El tamaño de las letras se ajusta solo.'}),list,addBtn,preview),
      el('div',{class:'co-col'},field('Comprobante',boleta),
        el('fieldset',{class:'co-fieldset'},el('legend',{text:'¿Para cuándo lo necesitas?'}),options),summary)),
    el('div',{class:'co-grid'},field('Tu nombre',who),field('Teléfono / WhatsApp',tel,'Te escribimos para confirmar el pedido y el pago.')),
    msg,send,
    el('p',{class:'co-muted',text:'Enviar la solicitud no compromete el pago: primero revisamos tu diseño y te confirmamos.'}));
  dlg.append(form);document.body.append(dlg);
  form.querySelector('.co-x').addEventListener('click',close);
  dlg.addEventListener('cancel',e=>{e.preventDefault();close()});
  dlg.addEventListener('click',e=>{if(e.target===dlg)close()});

  const totalQty=()=>rows.reduce((a,r)=>a+Math.max(1,Math.min(20,Math.floor(Number(r.qty.value))||1)),0);
  const rowOk=r=>Boolean(r.fit&&r.fit.polygons.length);
  const refreshSend=()=>{send.disabled=!(rows.length&&rows.every(rowOk)&&state.quote&&who.value.trim().length>1&&tel.value.replace(/\D/g,'').length>=8)};
  const showPreview=r=>{
    state.active=r;
    const value=r.name.value.trim();
    if(!value){preview.replaceChildren(el('p',{class:'co-muted',text:'Escribe un nombre para ver cómo queda.'}));return}
    if(r.error){preview.replaceChildren(el('p',{class:'co-bad',text:r.error}));return}
    if(!r.fit)return;
    const holder=el('div',{class:'co-svg'});holder.innerHTML=engine.previewSvg({silhouette:cfg.silhouette,result:r.fit,showAnchors:false,size:420,neutral:true});
    preview.replaceChildren(holder,el('p',{class:'co-muted',text:'Así se vería, más o menos. Revisamos cada diseño antes de imprimirlo y te avisamos si hay algo que ajustar.'+(r.fit.puntosSinUnir?' Los puntos y tildes los pegamos a mano al terminar.':'')}));
  };
  const choices=cfg.fonts?.choices||[],fontOf=r=>r.font?.value||cfg.fonts?.default||DEFAULT_FONT;
  const drawName=async r=>{
    const value=r.name.value.trim();r.fit=null;r.error='';r.fitFont=fontOf(r);
    if(value&&!/^[\p{L}][\p{L}\s.'-]*$/u.test(value))r.error='Usa solo letras, espacios, punto, guion o apóstrofe.';
    else if(value){
      try{
        await loadEngine();
        const font=await loadNameFont(fontOf(r),engine.parseFont);
        const fit=engine.fitName({font,silhouette:cfg.silhouette},value,cfg.params);
        if(value!==r.name.value.trim()||fontOf(r)!==r.fitFont)return;
        r.fit=fit;
      }catch(e){r.error=e.message}
    }
    r.mark.textContent=!value?'':r.error?'✗':'✓';
    if(state.active===r||!state.active)showPreview(r);
    refreshSend();
  };
  const drawQuote=async()=>{
    try{
      const r=await post('/api/public/custom/quote',{code:variant.code,boleta:boleta.value,
        items:rows.map(x=>({quantity:Math.max(1,Math.min(20,Math.floor(Number(x.qty.value))||1)),color:x.color?.value||''}))});
      state.quote=r;if(!r.options.some(o=>o.id===state.tier))state.tier='normal';
      options.replaceChildren(...r.options.map(o=>{
        const id='co-tier-'+o.id,input=el('input',{type:'radio',name:'tier',id,value:o.id,checked:o.id===state.tier});
        input.addEventListener('change',()=>{state.tier=o.id;drawSummary()});
        return el('label',{class:'co-tier',for:id},input,el('span',{},el('b',{text:o.label}),el('small',{text:'Lo recibes el '+fmtDate(o.date)})),
          el('em',{text:o.fee?'+'+money(o.fee):'Sin recargo'}));
      }));
      drawSummary();msg.textContent='';
    }catch(e){state.quote=null;msg.textContent=e.message}
    refreshSend();
  };
  let t1=0,t2=0;
  const quoteSoon=ms=>{clearTimeout(t2);t2=setTimeout(drawQuote,ms)};
  const addRow=()=>{
    if(rows.length>=MAX_ROWS)return;
    const r={};
    r.name=el('input',{type:'text',maxlength:'30',autocomplete:'off',placeholder:'Ej: Juan Pablo',required:true,'aria-label':'Nombre '+(rows.length+1)});
    r.color=variant.colors?.length>1?el('select',{'aria-label':'Color'},variant.colors.map(c=>el('option',{value:c,text:c}))):null;
    r.qty=el('input',{type:'number',min:'1',max:'20',value:'1',inputmode:'numeric','aria-label':'Cantidad',class:'co-qty'});
    r.font=choices.length>1?el('select',{'aria-label':'Tipo de letra',class:'co-font'},choices.map(f=>el('option',{value:f.id,text:f.label+' · '+f.style,selected:f.id===cfg.fonts.default}))):null;
    r.mark=el('span',{class:'co-mark','aria-hidden':'true'});
    r.del=el('button',{type:'button',class:'co-x','aria-label':'Quitar este nombre',text:'×'});
    r.root=el('div',{class:'co-row'},r.name,r.font,r.color,r.qty,r.mark,r.del);
    r.name.addEventListener('input',()=>{clearTimeout(t1);t1=setTimeout(()=>drawName(r),220)});
    r.name.addEventListener('focus',()=>{if(r.fit||r.error||!r.name.value.trim())showPreview(r)});
    r.qty.addEventListener('input',()=>quoteSoon(400));r.qty.addEventListener('change',()=>quoteSoon(150));
    r.color?.addEventListener('change',()=>quoteSoon(150));
    r.font?.addEventListener('change',()=>{state.active=r;drawName(r)});
    r.del.addEventListener('click',()=>{rows.splice(rows.indexOf(r),1);r.root.remove();if(state.active===r){state.active=null;if(rows[0])showPreview(rows[0])}syncRows();quoteSoon(100);refreshSend()});
    rows.push(r);list.append(r.root);syncRows();r.name.focus();
  };
  const syncRows=()=>{rows.forEach(r=>{r.del.hidden=rows.length<2});addBtn.hidden=rows.length>=MAX_ROWS};
  addBtn.addEventListener('click',()=>{addRow();quoteSoon(100);refreshSend()});
  const drawSummary=()=>{
    const o=state.quote?.options.find(x=>x.id===state.tier);if(!o){summary.replaceChildren();return}
    summary.replaceChildren(...[
      el('div',{},el('span',{text:`${state.quote.quantity} ${state.quote.quantity===1?'pieza':'piezas'} × ${money(state.quote.unitPrice)}`}),el('b',{text:money(state.quote.subtotal)})),
      o.fee?el('div',{},el('span',{text:'Recargo de urgencia'}),el('b',{text:money(o.fee)})):null,
      state.quote.ivaIncluded?el('div',{class:'co-muted'},el('span',{text:'IVA incluido en el total'}),el('b',{text:money(state.quote.ivaIncluded)})):null,
      el('div',{class:'co-total'},el('span',{text:'Total'}),el('b',{text:money(o.total)}))].filter(Boolean));
  };
  boleta.addEventListener('change',()=>quoteSoon(150));
  for(const c of [who,tel])c.addEventListener('input',refreshSend);

  form.addEventListener('submit',async e=>{
    e.preventDefault();if(send.disabled)return;
    send.disabled=true;send.textContent='Enviando…';msg.textContent='';
    try{
      const r=await post('/api/public/custom/request',{code:variant.code,boleta:boleta.value,tier:state.tier,
        items:rows.map(x=>({name:x.name.value.trim(),color:x.color?.value||'',font:x.font?fontOf(x):undefined,quantity:Math.max(1,Math.min(20,Math.floor(Number(x.qty.value))||1))})),
        customer:who.value.trim(),phone:tel.value.trim()});
      const wa=/^\d{9,15}$/.test(phone)?'https://wa.me/'+phone+'?text='+encodeURIComponent(`¡Hola! Hice la solicitud ${r.reference} (${r.productName} con ${r.names.length>1?'los nombres':'el nombre'} ${r.names.map(n=>'"'+n.name+'"').join(', ')}). ¿Me confirman el pago?`):'';
      dlg.replaceChildren(el('div',{class:'co-done'},
        el('div',{class:'co-check',text:'✓'}),el('h2',{text:'¡Solicitud enviada!'}),
        el('p',{text:`Número de solicitud ${r.reference}. Revisaremos tu diseño y te contactamos para confirmar el pago.`}),
        el('div',{class:'co-summary'},
          el('div',{},el('span',{text:r.productName+' × '+r.quantity+(r.names.length>1?' ('+r.names.map(n=>n.name).join(', ')+')':'')}),el('b',{text:money(r.subtotal)})),
          r.fee?el('div',{},el('span',{text:'Recargo · '+r.tierLabel}),el('b',{text:money(r.fee)})):null,
          el('div',{class:'co-muted'},el('span',{text:r.boleta==='Sí'?'Boleta con IVA incluido':'Comprobante simple, sin IVA'}),el('b',{text:r.ivaIncluded?money(r.ivaIncluded):''})),
          el('div',{class:'co-total'},el('span',{text:'Total'}),el('b',{text:money(r.total)}))),
        el('p',{class:'co-ok',text:'Entrega estimada: '+fmtDate(r.deliveryDate)+'.'}),
        wa?el('a',{class:'ask',href:wa,target:'_blank',rel:'noopener noreferrer',text:'Avisar por WhatsApp'}):null,
        el('button',{type:'button',class:'co-link',text:'Cerrar'})));
      dlg.querySelector('.co-link').addEventListener('click',close);
    }catch(err){msg.textContent=err.message;send.textContent='Enviar solicitud';refreshSend()}
  });
  addRow();dlg.showModal();rows[0].name.focus();drawQuote();
}
