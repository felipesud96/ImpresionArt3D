// Vista del carrete de filamento; el color representa el material, no el carrete plástico.
export function filamentSpool(label,hex,escapeHtml=value=>String(value)){
 const color=/^#[0-9a-fA-F]{6}$/.test(String(hex||''))?hex:'#a7b5c2';
 const name=escapeHtml(String(label||''));
 return `<svg class="filament-spool" viewBox="0 0 68 68" role="img" aria-label="Carrete de filamento ${name}" style="--filament-color:${color}">
 <ellipse cx="16" cy="35" rx="10" ry="23" fill="#34465a" stroke="#263547" stroke-width="2"/>
 <path d="M16 12 46 10 46 58 16 58Z" fill="#556779"/>
 <path d="M18 17 45 15 45 52 18 53Z" fill="var(--filament-color)" stroke="#607387" stroke-width="1.5"/>
 <path d="m20 17 0 36m4-36 0 36m4-37 0 37m4-38 0 38m4-38 0 38m4-39 0 39" stroke="#172839" stroke-opacity=".20" stroke-width="1.5"/>
 <path d="M20 24q11-3 23-2M20 31q11-3 23-2M20 38q11-3 23-2M20 45q11-3 23-2" fill="none" stroke="#fff" stroke-opacity=".33" stroke-width="1.4"/>
 <ellipse cx="46" cy="34" rx="12" ry="25" fill="#dbe3ec" stroke="#53667a" stroke-width="2.5"/>
 <ellipse cx="46" cy="34" rx="8.5" ry="19" fill="#53667a"/>
 <ellipse cx="46" cy="34" rx="6.4" ry="15.5" fill="#a8b6c5"/>
 <ellipse cx="46" cy="34" rx="3.7" ry="8.5" fill="#f7fafc" stroke="#53667a" stroke-width="1.7"/>
 <path d="M39 18q-3 4-4 12" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>
 </svg>`;
}
