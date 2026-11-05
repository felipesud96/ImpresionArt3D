// Fuente única de navegación para escritorio y celular.
export const NAV=[['inicio','Inicio','home'],['pedidos','Pedidos','shopping'],['produccion','Producción','clock'],['catalogo','Catálogo','layers'],['inventario','Inventario','package'],['filamentos','Filamentos','droplet'],['empaques','Insumos y empaques','gift'],['clientes','Clientes','shopping'],['compras','Compras','wallet'],['finanzas','Finanzas','chart'],['ahorro','Ahorro','target'],['configuracion','Configuración','settings']];
const MOBILE_PRIMARY=new Set(['inicio','pedidos','produccion','catalogo','inventario']);
export function mobileNavigationGroups(nav=NAV){return {
  primary:nav.filter(([route])=>MOBILE_PRIMARY.has(route)),
  more:nav.filter(([route])=>!MOBILE_PRIMARY.has(route))
};}
