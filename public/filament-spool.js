// Carrete 3D con bobinado, brillos, sombras y flancos perforados; tono siempre dinámico.
let spoolSvgId=0;
export function filamentSpool(label,hex,escapeHtml=value=>String(value)){
 const color=/^#[0-9a-fA-F]{6}$/.test(String(hex||''))?hex.toLowerCase():'#a7b5c2';
 const name=escapeHtml(String(label||''));
 const uid='pive-spool-'+(++spoolSvgId);
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const mix=(target,factor)=>'#'+rgb.map((v,i)=>Math.round(v*(1-factor)+target[i]*factor).toString(16).padStart(2,'0')).join('');
 const dark=mix([0,0,0],.40),midDark=mix([0,0,0],.22),light=mix([255,255,255],.29);
 const lustre=/seda|silk|metal|brillante|gloss/i.test(String(label));
 const threads=Array.from({length:42},(_,i)=>{
  const y=(34+i*2.75).toFixed(2);
  const dy=i%3===0?-.6:.45;
  return `<path d="M53 ${y} Q88 ${(Number(y)+dy-3).toFixed(2)} 128 ${(Number(y)+dy).toFixed(2)}" stroke="${i%4===0?light:dark}" stroke-width="${i%4===0?1.05:.75}" stroke-opacity="${i%4===0?.5:.36}" fill="none"/>`;
 }).join('');
 const windows=Array.from({length:5},(_,i)=>`<g transform="rotate(${i*72})">
  <path d="M-10-25 Q-17-35 -19-51 Q0-61 19-51 Q17-35 10-25 Q0-20-10-25Z" fill="url(#${uid}-window)" stroke="#131f2b" stroke-opacity=".86" stroke-width="3.5"/>
  <path d="M-12-29 Q-17-39 -18-50" fill="none" stroke="#a9bac7" stroke-opacity=".33" stroke-width="1.6"/>
 </g>`).join('');
 return `<svg class="filament-spool" viewBox="0 0 190 178" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Carrete de filamento ${name}" style="--filament-color:${color}">
 <defs>
  <linearGradient id="${uid}-coil" x1="0" y1="0" x2="1" y2=".16" gradientUnits="objectBoundingBox">
   <stop offset="0" stop-color="${dark}"/><stop offset=".18" stop-color="${midDark}"/>
   <stop offset=".43" stop-color="${color}"/><stop offset=".57" stop-color="${light}"/>
   <stop offset=".72" stop-color="${color}"/><stop offset="1" stop-color="${dark}"/>
  </linearGradient>
  <linearGradient id="${uid}-shell" x1="0" y1="0" x2="1" y2=".25">
   <stop offset="0" stop-color="#566573"/><stop offset=".18" stop-color="#1c2734"/>
   <stop offset=".43" stop-color="#64717c"/><stop offset=".58" stop-color="#2a3643"/>
   <stop offset=".85" stop-color="#141f2c"/><stop offset="1" stop-color="#596773"/>
  </linearGradient>
  <radialGradient id="${uid}-face" cx=".30" cy=".21" r=".86">
   <stop offset="0" stop-color="#70808e"/><stop offset=".26" stop-color="#344451"/>
   <stop offset=".62" stop-color="#192733"/><stop offset=".90" stop-color="#101b27"/>
   <stop offset="1" stop-color="#536473"/>
  </radialGradient>
  <linearGradient id="${uid}-edge" x1="0" y1="0" x2="1" y2="1">
   <stop offset="0" stop-color="#b4c0c9"/><stop offset=".18" stop-color="#50606e"/>
   <stop offset=".52" stop-color="#1d2b36"/><stop offset=".85" stop-color="#233342"/>
   <stop offset="1" stop-color="#8795a1"/>
  </linearGradient>
  <linearGradient id="${uid}-window" x1=".1" y1="0" x2=".9" y2="1">
   <stop offset="0" stop-color="${dark}"/><stop offset=".40" stop-color="${color}"/>
   <stop offset=".75" stop-color="${midDark}"/><stop offset="1" stop-color="#17212c"/>
  </linearGradient>
  <radialGradient id="${uid}-hub" cx=".27" cy=".25" r=".8">
   <stop offset="0" stop-color="#84939f"/><stop offset=".45" stop-color="#4b5966"/>
   <stop offset=".77" stop-color="#253340"/><stop offset="1" stop-color="#0e1822"/>
  </radialGradient>
  <radialGradient id="${uid}-hole" cx=".65" cy=".70" r=".8">
   <stop offset="0" stop-color="#080f16"/><stop offset=".52" stop-color="#121d27"/>
   <stop offset=".83" stop-color="#5d6c79"/><stop offset="1" stop-color="#acb7c0"/>
  </radialGradient>
  <linearGradient id="${uid}-shine" x1="0" y1="0" x2="1" y2=".4">
   <stop offset="0" stop-color="#ffffff" stop-opacity=".0"/>
   <stop offset=".28" stop-color="#ffffff" stop-opacity="${lustre?.34:.16}"/>
   <stop offset=".48" stop-color="#ffffff" stop-opacity=".03"/>
   <stop offset="1" stop-color="#0d141b" stop-opacity=".27"/>
  </linearGradient>
 </defs>
 <ellipse cx="94" cy="164" rx="68" ry="7" fill="#152638" opacity=".15"/>
 <path d="M40 31 C29 44 27 134 42 150 L56 151 L56 28Z" fill="#101d29"/>
 <ellipse cx="42" cy="90" rx="30" ry="64" fill="url(#${uid}-shell)" stroke="#1a2531" stroke-width="2"/>
 <ellipse cx="42" cy="90" rx="23" ry="57" fill="#192735" stroke="#9daab5" stroke-opacity=".18" stroke-width="1.4"/>
 <ellipse cx="42" cy="90" rx="17" ry="43" fill="#5c6874" opacity=".8"/>
 <path d="M48 31 Q88 23 130 31 L131 151 Q92 159 48 149Z" fill="url(#${uid}-coil)" stroke="${midDark}" stroke-width="1.8"/>
 <path d="M48 35 Q84 28 130 34" stroke="${light}" stroke-opacity=".52" stroke-width="2" fill="none"/>
 <path d="M48 145 Q85 154 130 146" stroke="${dark}" stroke-opacity=".63" stroke-width="2" fill="none"/>
 ${threads}
 <path d="M53 34 Q92 29 128 34 L128 146 Q93 149 53 143Z" fill="url(#${uid}-shine)"/>
 <path d="M58 42 Q61 80 58 135 M72 37 Q76 93 72 143" fill="none" stroke="#fff" stroke-opacity="${lustre?.22:.095}" stroke-width="2"/>
 <ellipse cx="122" cy="90" rx="38" ry="66" fill="#121c27" stroke="#0d1922" stroke-width="2.8"/>
 <path d="M123 24 Q135 23 143 28 L143 153 Q132 157 123 156Z" fill="url(#${uid}-edge)" opacity=".95"/>
 <g transform="translate(135 90) scale(.54 1)">
  <circle r="67" fill="url(#${uid}-edge)" stroke="#0e1823" stroke-width="2"/>
  <circle r="62" fill="url(#${uid}-face)" stroke="#8595a2" stroke-width="1.3" stroke-opacity=".72"/>
  <circle r="58.5" fill="none" stroke="#a3b0bb" stroke-width="1.6" stroke-opacity=".24"/>
  ${windows}
  <circle r="25" fill="url(#${uid}-edge)" stroke="#121f2a" stroke-width="3"/>
  <circle r="20.5" fill="url(#${uid}-hub)" stroke="#788a97" stroke-opacity=".72" stroke-width="1.3"/>
  <circle r="12.4" fill="#a6b4bf" opacity=".56"/>
  <circle r="10.8" fill="url(#${uid}-hole)" stroke="#121b26" stroke-width="2.5"/>
  <circle r="6.7" fill="#0c131b"/>
  <path d="M-59-8 Q-61-38 -37-55" fill="none" stroke="#d9e3e9" stroke-width="2.4" stroke-opacity=".43" stroke-linecap="round"/>
  <path d="M30 55 Q56 41 60 12" fill="none" stroke="#e5ebf0" stroke-width="2.2" stroke-opacity=".28" stroke-linecap="round"/>
  <circle r="64" fill="none" stroke="#0c1721" stroke-opacity=".65" stroke-width="2.4"/>
 </g>
 <path d="M152 35 Q163 55 164 79" fill="none" stroke="#f2f7fa" stroke-width="1.6" stroke-opacity=".30" stroke-linecap="round"/>
 </svg>`;
}
