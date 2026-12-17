# Pedidos personalizados (nombre en relieve)

Flujo: **catálogo público → solicitud → aprobación → pedido → 3MF → laminado → impresión**.

1. **Producto**: en el editor, «Es personalizable» guarda la silueta del adorno y los parámetros (`nameRelief`). El nombre se estira entre el ancla A (apoyado en una hoja) y el ancla B (en el aro); la altura total siempre es grosor del adorno + relieve.
2. **Catálogo público**: el cliente escribe su nombre, ve el resultado, elige entrega (normal, 1 semana, 3 días) y comprobante (simple o boleta con IVA incluido) y envía la solicitud. El servidor recalcula precio y plazo; nada entra a producción sin aprobación.
3. **Producción → Personalizados**: se revisa el diseño, se descarga el 3MF y se aprueba (crea el pedido normal). Plazos y recargos se editan en «Plazos y recargos por urgencia».
4. **Agente del taller** (opcional, `agent/README.md`): lamina y sube el G-code a Moonraker; la impresión solo inicia al confirmar «Cama libre».

Requisitos: PostgreSQL/Supabase. Variable opcional `AGENT_TOKEN` para el agente. El comprobante no es un documento tributario.

## Varios nombres en una solicitud
El cliente puede agregar hasta 10 nombres (máximo 30 piezas en total) en una sola solicitud. Cada nombre queda como una esfera separada
(con su 3MF y su turno en la cola de impresión), pero comparten número de solicitud, plazo de entrega y recargo de urgencia, que se calcula
sobre el tiempo total. En el panel se aprueba o rechaza el pedido completo desde el primer nombre y se crea **un solo pedido** con una línea por nombre.
El pedido pasa a *Impreso* cuando termina la última esfera.

## Puntos de la i y tildes
No se unen con puentes: quedan como piezas sueltas de 5 mm y se pegan a mano con una gota de adhesivo. La vista previa del editor avisa cuántas hay.

## Texto sobre una superficie de un modelo (esculturas con base, pesas, placas)
En el editor del producto, sección «Producto personalizable en 3D», elige **«Sobre una superficie del modelo»** y sube el 3MF completo.
1. La app lee el modelo y muestra un visor 3D (se gira con el mouse). Las superficies planas libres que miran hacia arriba aparecen pintadas de color.
2. Haz clic en la superficie donde va el texto (o usa los botones «Superficie N»).
3. Con la vista superior de esa superficie, marca con un clic dónde empieza y dónde termina el texto, igual que en la esfera.
4. Al pedir, el servidor toma el modelo original guardado en el almacenamiento privado y le agrega el texto en relieve (1 mm por defecto) sobre esa superficie.
No usa IA: es todo cálculo de la propia app, así que agregar un producto nuevo no consume tokens.
Limitaciones: la superficie debe ser horizontal y libre; el texto sale recto (no hay texto curvo todavía) y es del color del resto de la pieza.
