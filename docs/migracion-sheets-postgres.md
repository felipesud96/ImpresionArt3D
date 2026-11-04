# Migración gradual desde Google Sheets: costo por filamento + empaque + luz

## Decisión aprobada
- Usar **potencia promedio (W)** configurable por impresora (Ender-3 V3 KE), no el consumo real por impresión.
- Usar **tarifa CLP/kWh editable**, con **historial y fecha de vigencia**, sin reescribir valores anteriores.
- Reutilizar `product.hours` y las horas propias de cada variante; no pedir al usuario que ingrese otra vez el tiempo.
- El nuevo costo de fabricación por unidad es: gramos por color × CLP/gramo + empaques por unidad × CLP/unidad + (W promedio / 1000) × horas por unidad × CLP/kWh.
- IVA, gastos generales, depreciación, pérdidas, diezmo y margen deben mostrarse por separado, no sumarse silenciosamente a este costo de fabricación.

## Qué contiene esta etapa
- `server/cost-engine.js`: motor puro, sin dependencia de Google Sheets, con validación de entradas y desglose.
- `tests/cost-engine.test.js`: tests de productos, cantidades, colores, cambios tarifarios e inputs faltantes.
- `db/001-costing.sql`: **borrador** de tablas para guardar potencia, tarifas históricas y snapshots de costo.

**No está conectado todavía a la pantalla de Configuración ni a Render.** No se deben publicar valores predeterminados como si fueran mediciones reales de la impresora o de la cuenta de luz.

## Próxima etapa: migrar sin pérdida
1. Respaldar íntegramente la hoja actual y exportar todos los datos auxiliares de la app (PiVe App, PiVe Empaques, Variantes, Media, Costos, Categorías).
2. Crear tablas de productos, variantes, recetas, pedidos, compras, inventario, empaques, movimientos, clientes, pagos y gastos en PostgreSQL.
3. Crear una tarea de importación idempotente que preserve los códigos originales y los IDs históricos, con reporte de recuentos y duplicados.
4. Comparar productos, stock, cobros y pedidos con la planilla antes de conmutar lecturas. **No borrar ni desconectar Sheets** durante la validación.
5. Crear API autenticada para configurar los W promedio y agregar tarifas CLP/kWh con fecha de vigencia. Proteger las credenciales de base de datos en las variables privadas del servidor.
6. Incorporar `calculateManufacturingCost` a cotizaciones/pedidos nuevos. Guardar el snapshot en una transacción al confirmar el pedido.
7. Mostrar en Configuración la potencia, tarifa vigente y su historial; mostrar en el catálogo los costos actualizados de nuevos trabajos.
8. Habilitar conmutación mediante bandera de configuración, probar los flujos de producción y recién entonces retirar la dependencia operativa de Google Sheets.

## Consideraciones
- No se ha fijado una potencia ni una tarifa inicial: el propietario debe configurarlas.
- Las tarifas anteriores y los snapshots son inmutables; editar la tarifa significa añadir una nueva vigencia.
- Si un producto lleva varias unidades de empaque por impresión, su cantidad debe registrarse como **por unidad**. En un pedido, un empaque único para todo el pedido requerirá un cálculo específico para evitar doble cobro.
- Las estimaciones del inventario actuales pueden proceder de fórmulas de Sheets: las nuevas tablas deben definir costo promedio o FIFO y no sustituir retrospectivamente los valores históricos.
- Los estados de los pedidos no deben restar dos veces el filamento ni el empaque.
- Mantener el respaldo de Sheets en modo solo lectura durante un periodo de comprobación.
