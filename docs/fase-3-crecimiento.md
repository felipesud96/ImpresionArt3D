# Fase 3 · Crecimiento comercial y expansión de ImpresionArt3D

## 1. CRM con seguimiento

- En **Clientes** se muestra el estado de las cotizaciones, los clientes por canal declarado y los seguimientos programados.
- Desde cada ficha puedes guardar canal, próxima fecha, nota interna y autorización explícita para mensajes comerciales.
- La pantalla de Inicio sugiere revisar seguimientos vencidos y cotizaciones enviadas que lleven al menos siete días sin decisión.
- **No se envían mensajes automáticos ni se crean pagos o reservas.** Una tarea marcada por fecha solo aparece dentro de la aplicación cuando ingresas.
- Los datos comerciales se asocian por nombre normalizado porque ese es el identificador histórico disponible. Si el mismo nombre tiene teléfonos distintos, el guardado se bloquea para no confundir personas.

## 2. Catálogo público seguro

- En **Catálogo** encontrarás un recuadro para definir el WhatsApp comercial y abrir `/catalogo-publico.html`.
- Los productos se muestran al público **solo después de autorizarlos uno a uno** desde la ficha de cada producto.
- El endpoint anónimo `GET /api/public/catalog` devuelve únicamente: código, nombre, categoría, dimensiones descriptivas, imagen previamente autorizada, precio de venta, opciones visibles y teléfono del negocio.
- Nunca devuelve clientes, notas internas, márgenes, compras, pedidos, inventario, claves ni costos de fabricación.
- Un producto archivado, desactivado o sin autorización deja de aparecer. Retirarlo del catálogo público no borra pedidos ni productos.
- El cliente consulta mediante un enlace a WhatsApp. **No hay checkout, registro automático de pedidos, reservas ni procesamiento de pagos.**
- Los productos enviados por enlace directo siguen sujetos a las mismas reglas de autorización; cambiar la URL no permite ver un SKU oculto.
- El catálogo es una página independiente del panel privado y se mantiene fuera de los buscadores mediante la etiqueta `noindex` hasta una decisión posterior.

## 3. Parque de impresoras y escalabilidad

- En **Producción** puedes registrar hasta veinte impresoras, sus nombres, modelos, estados, horas acumuladas y observaciones.
- El control es manual. No utiliza contraseñas de Creality Cloud, no inicia trabajos y no sustituye las órdenes de fabricación.
- Este registro es una preparación para futuras asignaciones de pedidos, mantenimiento, indicadores por equipo y conexiones a dispositivos.

## 4. Integraciones y automatizaciones

- Integración práctica inicial: enlaces de producto a WhatsApp con mensaje redactado.
- Fuente de catálogo JSON **solo lectura** para una futura tienda o conector, sin necesidad de usar el endpoint privado.
- Recordatorios dentro de la aplicación (fecha de seguimiento y cotizaciones enviadas antiguas).
- No se conecta con Meta Business API, pagos, e-commerce ni impresoras mediante puente: tales sistemas requieren credenciales, permisos, pruebas y condiciones de uso propias.

## 5. Persistencia, seguridad y límites

- El servidor mantiene la sesión y token CSRF para todas las acciones de CRM, publicación y máquinas.
- Solo existe una nueva ruta de lectura pública y está explícitamente limitada a la lista de autorización comercial.
- Por seguridad, el catálogo público está vacío hasta que un administrador publique productos.
- Los registros adicionales continúan en el documento JSONB versionado de PostgreSQL; la normalización por tablas es una etapa pendiente.
- Las pruebas Node.js y Playwright emplean registros ficticios. Ningún ensayo modifica clientes, existencias ni pedidos productivos.
- Después de integrar a `main`, verificar que Render complete el despliegue antes de comunicarlo como publicado.
