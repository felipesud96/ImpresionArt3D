# Fase 2 — Producción, inventario y control financiero

Esta fase incorpora herramientas operativas en la aplicación, sobre el backend PostgreSQL actual, sin ejecutar migraciones de tablas ni tocar compras, inventarios o pagos existentes durante la instalación.

## 1. Recetas versionadas

- Una versión registra **solo la receta física**: gramos y colores base, horas, empaques, insumos fijos y consumo del complemento opcional.
- Cada producto histórico parte con una versión marcada **primera observada**. No se reconstruye una historia que la aplicación nunca registró.
- Al cambiar la receta, se agrega una versión inmutable; el precio de venta no crea una versión nueva.
- Los pedidos nuevos conservan la versión física y los colores efectivamente elegidos, junto con sus costos congelados.
- Al modificar un pedido ya existente se conserva la versión de los artículos anteriores cuando corresponda. Los artículos nuevos utilizan la versión vigente.

## 2. Fichas de fabricación

Desde **Producción**, cada pedido permite abrir una ficha técnica imprimible con los productos, cantidades, colores solicitados, tiempos de receta, insumos, empaque y personalización.

- La ficha utiliza la receta histórica si existe.
- En pedidos antiguos sin receta congelada, la ficha advierte que la información tomada del catálogo es solo referencial.
- Los perfiles de Creality Print, las boquillas y la máquina asignada aún se verifican manualmente; no se han automatizado.

## 3. Registro de trabajo real

En el mismo tablero se pueden agregar sesiones de fabricación por pedido:
- Horas reales.
- Gramos reales.
- Unidades fallidas.
- Costo real **medido**, opcional.
- Fecha y observación.

Se compara contra los datos previstos, sin tratar cifras ausentes como ceros reales. Un reintento con el mismo identificador no duplica un registro.

**Seguridad:** registrar una sesión no cambia el estado del pedido, no descuenta stock, no agrega compras ni altera el costo congelado. La merma real debe descontarse mediante la función existente de Filamentos; no se deben registrar los mismos gramos dos veces. En una fase posterior se puede automatizar esta conciliación mediante transacciones de inventario.

## 4. Reposición sugerida

Desde **Materiales → Resumen** se calcula una cantidad de compra a partir de:
- Stock disponible, que ya considera reservas.
- Stock mínimo.
- Consumo histórico de pedidos entregados de los últimos 60 días.
- Plazo de reposición del proveedor y días de cobertura que selecciona el usuario.

Si no existe historial de consumo, solo se sugiere reponer bajo el mínimo registrado. No se genera una orden de compra automáticamente.

**Límite de datos:** el sistema conoce la fecha del pedido, pero no siempre la fecha real de fabricación o entrega. Por ello esta primera predicción se basa en la fecha del pedido entregado y debe interpretarse como una aproximación operativa.

## 5. Proyección de caja de 13 semanas

Nueva pestaña **Finanzas → Caja 13 semanas**:
- Dinero disponible que ingresa el usuario para el escenario.
- Gastos semanales estimados que ingresa el usuario.
- Porcentaje supuesto de cobro.
- Saldos pendientes en pedidos con fechas de entrega futuras.
- Importes vencidos, sin fecha, o fuera del horizonte se muestran aparte.

La entrega se usa solo como supuesto de fecha de cobro. No se inventan vencimientos de proveedores, IVA, sueldos ni compras futuras. Los supuestos se guardan localmente en ese navegador, sin crear registros financieros.

## 6. Datos, privacidad y despliegue

- El backend sigue utilizando el documento JSONB versionado mediante CAS: la fase 2 amplía el esquema lógico, no la tabla física.
- El acceso de la API se mantiene detrás de la sesión y CSRF existentes.
- Las pruebas Node y Playwright se ejecutan con datos ficticios.
- No se habilita conexión a impresoras ni se inician impresiones.
- La siguiente etapa de escalabilidad debe normalizar las tablas de trabajo, movimientos y órdenes, y automatizar compras y conciliaciones con transacciones.
