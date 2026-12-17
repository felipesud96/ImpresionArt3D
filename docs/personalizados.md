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
