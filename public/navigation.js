// Fuente única de navegación para escritorio y celular.
export const NAV=[['inicio','Inicio','home'],['pedidos','Pedidos','shopping'],['cotizaciones','Cotizaciones','wallet'],['produccion','Producción','clock'],['catalogo','Catálogo','layers'],['inventario','Inventario','package'],['filamentos','Filamentos','droplet'],['empaques','Insumos y empaques','gift'],['clientes','Clientes','shopping'],['compras','Compras','wallet'],['finanzas','Finanzas','chart'],['calculadora','Calculadora de costos','chart'],['caja','Flujo de caja','wallet'],['estadisticas','Estadísticas','chart'],['ahorro','Ahorro','target'],['configuracion','Configuración','settings'],['modelos3d','Plantillas 3D','layers']];
const MOBILE_PRIMARY=new Set(['inicio','pedidos','produccion','catalogo','inventario']);
export function mobileNavigationGroups(nav=NAV){return {
  primary:nav.filter(([route])=>MOBILE_PRIMARY.has(route)),
  more:nav.filter(([route])=>!MOBILE_PRIMARY.has(route))
};}

// Agrupación visual sin reemplazar las rutas existentes ni sus enlaces guardados.
// Cada submódulo sigue usando la misma ruta histórica (hash) y la misma API.
export const MODULES=[
 {id:'inicio',label:'Inicio',icon:'home',route:'inicio',tabs:[['inicio','Resumen']]},
 {id:'ventas',label:'Ventas',icon:'shopping',route:'pedidos',tabs:[['pedidos','Pedidos'],['cotizaciones','Cotizaciones'],['clientes','Clientes'],['catalogo','Catálogo']]},
 {id:'produccion',label:'Producción',icon:'clock',route:'produccion',tabs:[['produccion','Tablero'],['modelos3d','Plantillas 3D']]},
 {id:'materiales',label:'Materiales',icon:'package',route:'inventario',tabs:[['inventario','Resumen'],['filamentos','Filamentos'],['empaques','Insumos y empaques'],['compras','Compras']]},
 {id:'finanzas',label:'Finanzas',icon:'chart',route:'finanzas',tabs:[['finanzas','Resultados'],['calculadora','Calculadora de costos'],['caja','Caja 13 semanas'],['estadisticas','Estadísticas'],['ahorro','Ahorro']]},
 {id:'configuracion',label:'Configuración',icon:'settings',route:'configuracion',tabs:[['configuracion','Ajustes']]}
];
export const moduleForRoute=route=>MODULES.find(group=>group.tabs.some(([page])=>page===route))||MODULES[0];
export const mainModuleNavigation=()=>MODULES.map(g=>[g.route,g.label,g.icon]);
export const moduleNavigationGroups=()=>{
 const nav=mainModuleNavigation();
 return {primary:nav.filter(([route])=>route!=='configuracion'),
  more:nav.filter(([route])=>route==='configuracion')};
};
export const moduleTabs=route=>moduleForRoute(route).tabs;
