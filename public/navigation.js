// Fuente única de navegación. Cada pantalla se declara UNA vez en ROUTES (etiqueta, pestaña, ícono)
// y los módulos solo dicen cuáles agrupan. NAV y MODULES se derivan de aquí, así no pueden divergir.
// Las rutas (hash) no cambian, por lo que los enlaces guardados y la API siguen funcionando.
const ROUTES={
 inicio:{label:'Inicio',tab:'Resumen',icon:'home'},
 pedidos:{label:'Pedidos',icon:'shopping'},
 cotizaciones:{label:'Cotizaciones',icon:'wallet'},
 produccion:{label:'Producción',tab:'Tablero',icon:'clock'},
 catalogo:{label:'Productos',icon:'layers'},
 inventario:{label:'Stock',tab:'Stock',icon:'package'},
 filamentos:{label:'Filamentos',icon:'droplet',parent:'inventario'},
 empaques:{label:'Insumos y empaques',icon:'gift',parent:'inventario'},
 clientes:{label:'Clientes',icon:'shopping'},
 compras:{label:'Compras',icon:'wallet',parent:'inventario'},
 finanzas:{label:'Finanzas',tab:'Resultados',icon:'chart'},
 calculadora:{label:'Calculadora de costos',icon:'chart'},
 caja:{label:'Flujo de caja',tab:'Caja 13 semanas',icon:'wallet'},
 estadisticas:{label:'Estadísticas',icon:'chart'},
 ahorro:{label:'Ahorro',icon:'target'},
 configuracion:{label:'Configuración',tab:'Ajustes',icon:'settings'},
 modelos3d:{label:'Personalizados',icon:'layers'}
};
export const NAV=Object.entries(ROUTES).map(([route,r])=>[route,r.label,r.icon]);

// Agrupado por lo que se hace: vender, producir, tener productos y stock, y ver el dinero.
// `route` es la pantalla a la que lleva el módulo al tocarlo.
const GROUPS=[
 {id:'inicio',label:'Inicio',icon:'home',route:'inicio',routes:['inicio']},
 {id:'ventas',label:'Ventas',icon:'shopping',route:'pedidos',routes:['pedidos','cotizaciones','clientes']},
 {id:'produccion',label:'Producción',icon:'clock',route:'produccion',routes:['produccion','modelos3d']},
 {id:'productos',label:'Productos y stock',icon:'package',route:'catalogo',routes:['catalogo','calculadora','inventario','filamentos','empaques','compras']},
 {id:'finanzas',label:'Finanzas',icon:'chart',route:'finanzas',routes:['finanzas','caja','estadisticas','ahorro']},
 {id:'configuracion',label:'Configuración',icon:'settings',route:'configuracion',routes:['configuracion']}
];
// Las rutas con `parent` son secciones internas de otra pestaña (p. ej. Filamentos dentro de Stock):
// no suman pestañas al módulo, pero siguen siendo páginas válidas y pertenecen a su módulo.
export const MODULES=GROUPS.map(({routes,...group})=>({...group,routes,
 tabs:routes.filter(route=>!ROUTES[route].parent).map(route=>[route,ROUTES[route].tab||ROUTES[route].label])}));
export const tabForRoute=route=>ROUTES[route]?.parent||route;
// Secciones de la pantalla Stock, en el orden en que se muestran.
export const STOCK_SECTIONS=[['inventario','Resumen y compras sugeridas'],['filamentos','Filamentos'],['empaques','Insumos y empaques'],['compras','Compras']];

const MOBILE_PRIMARY=new Set(['inicio','pedidos','produccion','catalogo','inventario']);
export function mobileNavigationGroups(nav=NAV){return {
  primary:nav.filter(([route])=>MOBILE_PRIMARY.has(route)),
  more:nav.filter(([route])=>!MOBILE_PRIMARY.has(route))
};}
export const moduleForRoute=route=>MODULES.find(group=>group.routes.includes(route))||MODULES[0];
export const mainModuleNavigation=()=>MODULES.map(g=>[g.route,g.label,g.icon]);
// Seis módulos caben en la barra inferior; no hace falta un botón «Más» para uno solo.
export const moduleNavigationGroups=()=>({primary:mainModuleNavigation(),more:[]});
export const moduleTabs=route=>moduleForRoute(route).tabs;
