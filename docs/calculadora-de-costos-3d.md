# Calculadora de costos 3D · ImpresionArt3D

## Dónde está
Ingresar al panel administrativo y abrir **Finanzas → Calculadora de costos** (ruta `#calculadora`).

## Qué permite
1. Escribir un nombre temporal, el filamento, gramos, horas y unidades a fabricar.
2. Tomar el costo por gramo del inventario y la potencia/tarifa eléctrica ya configuradas (editable exclusivamente para el escenario).
3. Agregar hasta cinco materiales por producto: máximo un empaque y los insumos fijos que corresponda.
4. Considerar mano de obra, otros costos y provisión por fallas.
5. Elegir un margen sobre **venta neta** y decidir si el precio final incluye el IVA de boleta.
6. Comparar tres márgenes sugeridos y un precio de venta propuesto.
7. Guardar o actualizar hasta 50 simulaciones en PostgreSQL. Al abrir una se recalculan los costos con las referencias actuales; el guardado anterior conserva su precio de referencia.
8. Seleccionar **Crear producto con estos datos**. Se abre el editor y el usuario debe completar código, verificar receta y guardar voluntariamente.

## Política financiera
- Filamento = gramos × costo por gramo registrado, por unidad.
- Electricidad = potencia W / 1.000 × horas × tarifa por kWh.
- Materiales = consumo de cada empaque o insumo × costo por unidad.
- Provisión por fallas = costo de producción × porcentaje de fallas / (100 − porcentaje de fallas).
- Costo unitario estimado = producción + provisión + mano de obra + otros costos.
- Precio sugerido = costo unitario ÷ (1 − margen sobre venta neta) × (1 + tasa IVA si aplica), redondeado hacia arriba a $100 CLP.
- El margen no se confunde con el recargo sobre costo. Los precios propuestos permiten evaluar una contribución negativa.

**Estas son estimaciones comerciales y no asientos contables.** No se calcula amortización, costos de ventas históricos, gastos de envío ni impuestos de renta automáticamente. Ingresar esos conceptos en «Otros costos» cuando corresponda.

## Precauciones
- Crear una simulación no mueve stock, crea pedidos ni modifica precios.
- Si faltan gramos, horas, costo del filamento, potencia o tarifa, no se muestra un precio sugerido como si fuera confiable.
- El precio manual por gramo **solo vale en la simulación**. No edita un carrete.
- Mano de obra, provisiones y otros costos **no se trasladan automáticamente** al motor de costos del catálogo al abrir una ficha nueva. La interfaz advierte expresamente este límite.
- Un filamento no registrado se puede simular con costo manual, pero no crear desde esa ficha hasta registrarlo en inventario.
- El guardado compartido usa la misma autenticación y CSRF del backend; la ruta pública del catálogo no contiene estas simulaciones.
- La calculadora no utiliza `/api/quote`: el cotizador de clientes mantiene su flujo independiente.
