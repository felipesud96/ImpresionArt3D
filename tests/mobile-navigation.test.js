import test from 'node:test';
import assert from 'node:assert/strict';
import {NAV,mobileNavigationGroups} from '../public/navigation.js';

test('navegación móvil incluye todas las secciones sin duplicarlas',()=>{
 const {primary,more}=mobileNavigationGroups();
 assert.equal(primary.length,5);
 assert.deepEqual(primary.map(([route])=>route),['inicio','pedidos','produccion','catalogo','inventario']);
 assert.deepEqual([...primary,...more].map(([route])=>route).sort(),NAV.map(([route])=>route).sort());
 assert.equal(new Set([...primary,...more].map(([route])=>route)).size,NAV.length);
});

test('Más contiene Finanzas, Compras, Filamentos, Empaques y Configuración',()=>{
 const routes=mobileNavigationGroups().more.map(([route])=>route);
 for(const route of ['finanzas','compras','filamentos','empaques','ahorro','clientes','configuracion'])assert.ok(routes.includes(route),route);
});
