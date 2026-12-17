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
let engine=null,font=null;
async function loadEngine(){
  if(engine)return;
  engine=await import('./name-relief.js');
  const r=await fetch('/fonts/Pacifico-Regular.ttf');if(!r.ok)throw new Error('No se pudo cargar la tipografía.');
  font=engine.parseFont(await r.arrayBuffer());
}

export function openCustomOrder(product,variant,{phone=''}={}){
  const cfg=product.custom,dlg=el('dialog',{class:'co-dialog','aria-label':'Personalizar '+product.name});
  const state={quote:null,tier:'normal',fit:null};
  const name=el('input',{type:'text',maxlength:'30',autocomplete:'off',placeholder:'Ej: Juan Pablo',required:true});
  const colorSel=variant.colors?.length>1?el('select',{},variant.colors.map(c=>el('option',{value:c,text:c}))):null;
  const qty=el('input',{type:'number',min:'1',max:'20',value:'1',inputmode:'numeric'});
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
      el('div',{class:'co-col'},field(cfg.fieldLabel||'Nombre',name,'Hasta 30 letras. El tamaño de las letras se ajusta solo.'),preview),
      el('div',{class:'co-col'},colorSel?field('Color',colorSel):null,field('Cantidad',qty),field('Comprobante',boleta),
        el('fieldset',{class:'co-fieldset'},el('legend',{text:'¿Para cuándo lo necesitas?'}),options),summary)),
    el('div',{class:'co-grid'},field('Tu nombre',who),field('Teléfono / WhatsApp',tel,'Te escribimos para confirmar el pedido y el pago.')),
    msg,send,
    el('p',{class:'co-muted',text:'Enviar la solicitud no compromete el pago: primero revisamos tu diseño y te confirmamos.'}));
  dlg.append(form);document.body.append(dlg);
  form.querySelector('.co-x').addEventListener('click',close);
  dlg.addEventListener('cancel',e=>{e.preventDefault();close()});
  dlg.addEventListener('click',e=>{if(e.target===dlg)close()});

  const blocking=()=>(state.fit?.problems||[]).filter(p=>!/muy largo/i.test(p));
  const refreshSend=()=>{send.disabled=!(state.fit&&state.fit.polygons.length&&!blocking().length&&state.quote&&who.value.trim().length>1&&tel.value.replace(/\D/g,'').length>=8)};
  const drawName=async()=>{
    const value=name.value.trim();
    if(!value){state.fit=null;preview.replaceChildren(el('p',{class:'co-muted',text:'Escribe un nombre para ver cómo queda.'}));refreshSend();return}
    if(!/^[\p{L}][\p{L}\s.'-]*$/u.test(value)){state.fit=null;preview.replaceChildren(el('p',{class:'co-bad',text:'Usa solo letras, espacios, punto, guion o apóstrofe.'}));refreshSend();return}
    try{
      await loadEngine();
      const fit=engine.fitName({font,silhouette:cfg.silhouette},value,cfg.params);
      if(value!==name.value.trim())return;
      state.fit=fit;
      const holder=el('div',{class:'co-svg'});holder.innerHTML=engine.previewSvg({silhouette:cfg.silhouette,result:fit,showAnchors:false,size:420});
      const bad=blocking(),warn=(fit.problems||[]).filter(p=>/muy largo/i.test(p));
      preview.replaceChildren(holder,
        bad.length?el('p',{class:'co-bad',text:'Este nombre no se puede ajustar al diseño: '+bad.join(' ')+' Prueba con otro nombre o escríbenos.'}):
        el('p',{class:'co-ok',text:'¡Se ve bien! El nombre queda firme en el diseño.'+(warn.length?' Las letras quedarán pequeñas.':'')}));
    }catch(e){state.fit=null;preview.replaceChildren(el('p',{class:'co-bad',text:e.message}))}
    refreshSend();
  };
  const drawQuote=async()=>{
    const q=Math.max(1,Math.min(20,Math.floor(Number(qty.value))||1));
    try{
      const r=await post('/api/public/custom/quote',{code:variant.code,quantity:q,boleta:boleta.value,color:colorSel?.value||''});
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
  const drawSummary=()=>{
    const o=state.quote?.options.find(x=>x.id===state.tier);if(!o){summary.replaceChildren();return}
    summary.replaceChildren(...[
      el('div',{},el('span',{text:`${state.quote.quantity} × ${money(state.quote.unitPrice)}`}),el('b',{text:money(state.quote.subtotal)})),
      o.fee?el('div',{},el('span',{text:'Recargo de urgencia'}),el('b',{text:money(o.fee)})):null,
      state.quote.ivaIncluded?el('div',{class:'co-muted'},el('span',{text:'IVA incluido en el total'}),el('b',{text:money(state.quote.ivaIncluded)})):null,
      el('div',{class:'co-total'},el('span',{text:'Total'}),el('b',{text:money(o.total)}))].filter(Boolean));
  };
  let t1=0,t2=0;
  name.addEventListener('input',()=>{clearTimeout(t1);t1=setTimeout(drawName,220);});
  for(const c of [qty,boleta,colorSel].filter(Boolean))c.addEventListener('change',()=>{clearTimeout(t2);t2=setTimeout(drawQuote,150)});
  qty.addEventListener('input',()=>{clearTimeout(t2);t2=setTimeout(drawQuote,400)});
  for(const c of [who,tel])c.addEventListener('input',refreshSend);

  form.addEventListener('submit',async e=>{
    e.preventDefault();if(send.disabled)return;
    send.disabled=true;send.textContent='Enviando…';msg.textContent='';
    try{
      const r=await post('/api/public/custom/request',{code:variant.code,quantity:Number(qty.value),boleta:boleta.value,tier:state.tier,
        color:colorSel?.value||'',name:name.value.trim(),customer:who.value.trim(),phone:tel.value.trim()});
      const wa=/^\d{9,15}$/.test(phone)?'https://wa.me/'+phone+'?text='+encodeURIComponent(`¡Hola! Hice la solicitud ${r.reference} (${r.productName} con el nombre "${r.name}"). ¿Me confirman el pago?`):'';
      dlg.replaceChildren(el('div',{class:'co-done'},
        el('div',{class:'co-check',text:'✓'}),el('h2',{text:'¡Solicitud enviada!'}),
        el('p',{text:`Número de solicitud ${r.reference}. Revisaremos tu diseño y te contactamos para confirmar el pago.`}),
        el('div',{class:'co-summary'},
          el('div',{},el('span',{text:r.productName+' × '+r.quantity}),el('b',{text:money(r.subtotal)})),
          r.fee?el('div',{},el('span',{text:'Recargo · '+r.tierLabel}),el('b',{text:money(r.fee)})):null,
          el('div',{class:'co-muted'},el('span',{text:r.boleta==='Sí'?'Boleta con IVA incluido':'Comprobante simple, sin IVA'}),el('b',{text:r.ivaIncluded?money(r.ivaIncluded):''})),
          el('div',{class:'co-total'},el('span',{text:'Total'}),el('b',{text:money(r.total)}))),
        el('p',{class:'co-ok',text:'Entrega estimada: '+fmtDate(r.deliveryDate)+'.'}),
        wa?el('a',{class:'ask',href:wa,target:'_blank',rel:'noopener noreferrer',text:'Avisar por WhatsApp'}):null,
        el('button',{type:'button',class:'co-link',text:'Cerrar'})));
      dlg.querySelector('.co-link').addEventListener('click',close);
    }catch(err){msg.textContent=err.message;send.textContent='Enviar solicitud';refreshSend()}
  });
  dlg.showModal();name.focus();drawQuote();
}
