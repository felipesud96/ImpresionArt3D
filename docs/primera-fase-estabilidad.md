# Primera fase: estabilidad, simplicidad y ensayo aislado

## Política central de costos
El módulo public/cost-policy.js define el cálculo puro de una receta por unidad: filamento, electricidad, empaque e insumos fijos. Calcula el estado de completitud, sin inventar costos. Catálogo, cotizador, vista previa de pedidos y motor de fabricación reutilizan las mismas reglas. Los costos congelados de ventas anteriores se conservan.

## Formularios progresivos
En creación y edición de productos, las partes adicionales de color se muestran solo cuando se agregan; los extras y personalizaciones se activan solo al necesitarlos. Las secciones desactivadas no envían datos. Los controles tienen validaciones visuales accesibles.

## Diseño
public/design-system.css define colores, espaciado, bordes, tamaños táctiles y estados de foco compartidos. El tema original se mantiene y la nueva hoja se carga al final. El service worker actualiza la versión de caché.

## Entorno de ensayo aislado
El workflow .github/workflows/staging-e2e.yml arranca una aplicación temporal con DEMO_MODE=true en GitHub Actions, sin acceso a la base real. Prueba escritorio y móvil en Chromium y adjunta capturas como artifacts del workflow. Para probar los controles del editor de PostgreSQL se intercepta la respuesta de estado con datos falsos; nunca se usa Supabase real.

**Esto es un entorno temporal de CI, no una URL pública de staging permanente.** Un servidor persistente aislado requeriría aprovisionamiento separado.

## Procedimiento de publicación
1. Validar sintaxis y pruebas de negocio con Node.js.
2. Ejecutar pruebas Playwright en entorno demo de GitHub Actions.
3. Revisar PR antes de integrar a main.
4. Verificar que Render publique el commit y que su estado sea live.
5. Si se detecta una regresión, revertir el commit; no alterar datos reales.

## Límites
- El backend mantiene un gran JSONB en PostgreSQL; normalización relacional corresponde a una fase posterior.
- Los costos son estimaciones comerciales y no constituyen cierre contable tributario.
- El ensayo demo no reemplaza pruebas de integración transaccional en una base aislada.
- La automatización reduce regresiones, pero no garantiza ausencia total de errores.
- No se modifican credenciales, compras, stock ni pagos de producción.
