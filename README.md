# ImpresionArt3D · Plataforma de gestión (empresa PiVe)

**Nombre comercial: ImpresionArt3D. Nombre de empresa: PiVe.** Aplicación web en español de Chile para gestionar el negocio de impresión 3D. Une la interfaz compacta del artefacto `PiVe · Gestión.html` con el **motor de Google Sheets de PiVe_mejorado**, sin obligarte a editar celdas desde el teléfono.

**Estado:** versión web unificada para Render con conexión a Google Sheets y backend PostgreSQL opcional. La migración se activa solo después de copiar y auditar los datos; consulta la sección «Separación de Google Sheets: PostgreSQL/Supabase» al final de este documento. Conserva un respaldo antes de cambiar la fuente de datos.

## Qué puedes hacer

- **Inicio:** tarjetas con ventas, ganancia, pedidos abiertos, stock disponible y meta de maquinaria.
- **Pedidos:** crear pedidos, seleccionar **hasta tres colores**, cambiar estados, registrar contactos y fechas de entrega, ver alertas y abrir WhatsApp. Con el registro auxiliar activado, puedes registrar **abonos parciales con su fecha real**.
- **Cotizador:** elegir producto, colores, unidades, precio e IVA; muestra costos por color, ganancia estimada, diezmo, stock faltante y fecha orientativa de entrega según la carga de impresión.
- **Catálogo:** agregar y editar productos con cada color al lado de sus gramos, y subir imágenes de producto con miniatura visible en la app.
- **Filamentos:** ver inventario físico, reservado y disponible; configurar mínimos y anotar pruebas/impresiones fallidas.
- **Compras:** registrar rollos de filamento y otras compras; confirmar recepción de filamento y llevar cuotas pagadas.
- **Finanzas:** utilidad contable, IVA, diezmo, obligaciones y punto de equilibrio básico por mes.
- **Ahorro:** meta para una máquina nueva, ahorro sugerido sobre cobros y registro separado de **depósitos y retiros reales**.
- **Móvil:** menú inferior, acciones rápidas, formularios adaptables e instalación como acceso directo (PWA).

## 1. Probar sin riesgo

Instala **Node.js 20 o superior**. En la carpeta del proyecto:

```bash
npm ci
npm start
```

Abre **http://localhost:10000**. Comienza con `DEMO_MODE=true` sin cuentas ni contraseñas.

Los datos del demo son **inventados** y están aislados por sesión. **No son tu planilla real.** Se borran cuando reinicias el servidor.

Para ejecutar las pruebas:

```bash
npm test
```

## 2. Subir a GitHub

1. Ya existe tu repositorio privado: **[felipesud96/ImpresionArt3D](https://github.com/felipesud96/ImpresionArt3D)**. No necesitas crear otro.
2. Descomprime el ZIP y sube **su contenido directamente a la raíz del repositorio** (sin una carpeta adicional), incluidos `public/`, `server/`, `tests/`, `package.json`, `package-lock.json` y `render.yaml`.
3. **No subas** un archivo `.env`, claves JSON, contraseñas ni capturas con datos reales.

Con Git autenticado también puedes ejecutar en esa carpeta:

```bash
git init
git add .
git commit -m "ImpresionArt3D: plataforma de gestion PiVe - version inicial"
git branch -M main
git remote add origin https://github.com/felipesud96/ImpresionArt3D.git
git push -u origin main
```

## 3. Publicar en Render (demo primero)

1. En <https://dashboard.render.com> entra en **New → Blueprint**.
2. Conecta el repositorio privado de GitHub.
3. Render detectará `render.yaml`, creará un servicio Node y generará un enlace `*.onrender.com`.
4. Confirma que las variables `DEMO_MODE=true` y `NODE_ENV=production` están activas.
5. Abre la URL desde el celular. Los visitantes verán **solo datos ficticios**.

El archivo `render.yaml` utiliza un servicio `web`, el runtime `node`, plan `free`, `npm ci --omit=dev` y `npm start`. La estructura se ajusta a la documentación oficial de Render: <https://render.com/docs/blueprint-spec>. Los planes y límites pueden cambiar.

## 4. Conectar tu Google Sheets real de forma privada

**Antes de cambiar el modo:** realiza una **copia de seguridad de tu planilla PiVe_mejorado**. Conviene probar con una copia hasta comprobar que tus fórmulas y descuentos coinciden con la operación real.

En [Google Cloud Console](https://console.cloud.google.com/):

1. Crea o selecciona un proyecto.
2. Habilita **Google Sheets API**.
3. Crea una **cuenta de servicio** con clave JSON propia de PiVe.
4. Comparte **tu planilla** con el `client_email` de esa cuenta, con permiso de **Editor**. La planilla no debe hacerse pública.

En Render → tu servicio → **Environment**, añade variables privadas:

| Variable | Descripción |
|---|---|
| `DEMO_MODE` | `false` |
| `GOOGLE_SHEET_ID` | ID de tu planilla real, entre `/d/` y `/edit` |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Contenido completo del JSON, **secreto** |
| `APP_USER` | Nombre de usuario personal |
| `APP_PASSWORD` | Contraseña exclusiva, larga y privada |
| `SESSION_SECRET` | Valor aleatorio de Render; no cambiar en cada despliegue |
| `CLOUDINARY_CLOUD_NAME` | Nombre de nube de Cloudinary |
| `CLOUDINARY_API_KEY` | API key privada de Cloudinary |
| `CLOUDINARY_API_SECRET` | API secret privada de Cloudinary |
| `CLOUDINARY_FOLDER` | Opcional. Carpeta de imágenes, ej. `impresionart3d/productos` |

También admite `GOOGLE_SERVICE_ACCOUNT_B64` como alternativa al JSON completo. Configura **solo una** de las dos opciones. **Nunca** pongas credenciales en el frontend o en GitHub.

Cuando despliegues en modo real, inicia sesión y verifica que aparecen los productos y el stock correcto. Las fórmulas existentes siguen en Google Sheets.

## 5. Activar las funciones adicionales (una vez)

La planilla original no tiene columnas para teléfonos, entregas o fechas individuales de abonos. Para no sobrescribir fórmulas, la app añade esa información de forma privada.

En la app real, abre **Configuración → Activar registro auxiliar** y confirma. Esta operación:

1. Crea la pestaña oculta **`PiVe App`**.
2. Las imágenes del catálogo se guardan aparte en Cloudinary y su asociación por producto queda registrada en la pestaña oculta **`PiVe Media`**.
3. **Importa** a un registro de movimientos los importes ya escritos en `Estado de Resultado` como gastos y ahorro mensual de noviembre de 2026 a octubre de 2027.
4. Sustituye **solamente las celdas mensuales C9:N9 y C15:N15** por fórmulas que suman los movimientos del registro. Así, los depósitos y retiros registrados en la web se reflejan también en el resultado de la planilla.
5. Conserva las demás fórmulas y las pestañas existentes de productos, ventas y stock.

**Importante:** esta activación modifica la estructura y esas celdas específicas del Sheets; por eso hay confirmación y recomendamos la copia previa. El registro se crea dentro del **mismo documento privado** y usa la misma cuenta de servicio. No es un servicio público adicional.

Después de activarlo podrás guardar:

- Teléfono de WhatsApp y entrega comprometida por pedido.
- Pagos parciales con fecha. El estado en Ventas se actualiza a **Abono** o **Pagado**.
- Depósitos o retiros del fondo de maquinaria, con historial.
- Otros gastos y mínimos de inventario por color.

## 6. Cómo calcula los números

**Costo comercial del producto:** utiliza el precio por gramo de cada color del inventario, más los costos operativos del producto que ya están incluidos en el Catálogo. El cotizador separa IVA, utilidad y diezmo. **No es un costeo FIFO exacto por venta**: la planilla conserva un auxiliar FIFO para valoración de stock y ese costeo necesita conciliación antes de usarlo como cierre contable.

**Diezmo:** referencia personal del 10 % sobre la **utilidad neta positiva**, no sobre el total de ventas. La reserva para comprar maquinaria es ahorro, **no un gasto** adicional.

**Cobros:** los pagos hechos desde la app se asignan al **mes real en que se recibieron**. Para pedidos anteriores marcados como `Pagado` sin eventos de cobro, se supone por ahora la fecha del pedido como referencia. Si ya existían `Abono` sin monto, se marca como **pendiente de conciliación**: no se inventa el saldo recibido.

**Punto de equilibrio:** es una estimación basada en un producto de referencia. Las cuotas son compromisos de **caja** y no deben restarse dos veces de la utilidad contable.

**Fecha estimada:** suma la cola de pedidos por imprimir, horas por producto, horas por día y un día de margen. No contempla fines de semana, averías o prioridades especiales.

## 7. Límites conocidos del modo Google Sheets

- La planilla actual calcula pedidos y catálogo hasta la fila **205**; los registros de merma hasta la **206**. El registro auxiliar está previsto hasta **3000 filas**. Si crece PiVe, deberán ampliarse esos límites.
- Las compras de `Insumos`, `Herramientas`, `Equipo` y `Otros` se pueden registrar, pero **todavía no hay descuento automático de stock de envases por cada producto**. No consideres ese seguimiento como implementado.
- Los saldos de `Estado de Resultado` cubren actualmente **noviembre de 2026 a octubre de 2027**. El historial auxiliar puede guardar movimientos posteriores, pero debes ampliar el informe para verlos por mes.
- Si editas gramos o colores de un producto antiguo, las fórmulas existentes de Sheets **pueden recalcular pedidos históricos**. Conviene congelar costos de ventas confirmadas antes de usar el sistema para cierres financieros definitivos.
- Se recomienda **una sola persona administrando** en modo real y una sola instancia de Render. Google Sheets no ofrece transacciones financieras completas ni bloqueo simultáneo entre servidores.
- En esta versión no existe sistema de devolución/reembolso automático ni conciliación de pagos previos con monto desconocido.
- No es software contable o tributario certificado.

## Arquitectura y archivos

```text
Celular o computador (PWA)
        ↓ HTTPS + cookie HttpOnly + CSRF
Node.js en Render (API con validaciones)
        ↓ Google Sheets API, cuenta de servicio privada
PiVe_mejorado (datos + fórmulas existentes)
        ├── PiVe App (movimientos opcionales, pestaña oculta)
        └── PiVe Media (asociación privada de imágenes, pestaña oculta)
        ↓
Cloudinary (archivos de imagen del catálogo)
```

```text
public/                  Interfaz, estilos, PWA y cotizador
server/index.js          Sesiones, API y escritura segura
server/schema.js         Correspondencia exacta con las columnas
server/google.js         Conexión de cuenta de servicio
server/quote.js          Cotizador y plazo orientativo
server/extras.js         Pagos, ahorro, gastos y datos auxiliares
server/media.js          Asociación privada producto ↔ imagen
server/cloudinary.js     Subida segura de imágenes a Cloudinary
server/demo.js           Registros de ejemplo aislados por sesión
tests/                   Pruebas automatizadas de la API y costos
render.yaml              Despliegue de Render
.env.example             Variables privadas de ejemplo
```

**No se entregan claves ni credenciales en este proyecto.**


## Variantes de producto (versión 0.4)

Un producto principal puede tener múltiples variantes con recetas y precios diferentes. Ejemplo: **Esfera Navidad** → **1 color a elección** (82 g) o **Blanco + Dorado** (78 g blancos + 4 g dorados).

En la web: **Catálogo → Nueva variante** en la tarjeta de un producto. Elige nombre, tipo, hasta 3 colores y sus gramos por unidad, precio y horas. Puedes editarla posteriormente desde la tarjeta y desactivarla para nuevos pedidos sin perder ventas anteriores.

- **LIBRE:** el cliente elige colores al cotizar o registrar el pedido; los gramos por parte se mantienen.
- **FIJA:** los colores de la receta no se pueden cambiar en el pedido ni en el cotizador.
- **Pedidos y cotizaciones:** primero se elige **Producto** y después **Variante**. El costo y el inventario usan las cantidades de la variante.
- **Google Sheets:** cada variante obtiene su propio **código SKU y su propia fila de Catálogo**. Las fórmulas existentes de Ventas, inventario y costos siguen trabajando por SKU sin reescribirlas. La pestaña oculta **PiVe Variantes** solo guarda la agrupación y las opciones de libre/fija/activa.
- **Compatibilidad:** los productos actuales siguen siendo la receta **Principal · colores a elección**, sin migración obligatoria. Crear una variante no cambia pedidos antiguos.
- **Fotografías:** las variantes muestran la imagen del producto base salvo que tengan una imagen propia en PiVe Media.

**Recomendación de seguridad:** prueba primero sobre tu copia ImpresionArt3D - PRUEBAS antes de cambiar GOOGLE_SHEET_ID a la planilla principal. No cambies colores ni gramos de variantes con pedidos históricos cerrados sin revisar las consecuencias: las fórmulas existentes podrían recalcular esos costos.

**Límite actual:** los SKU de variantes consumen filas disponibles del Catálogo, hasta la fila 205. El siguiente escalamiento sería una base de datos transaccional y congelar el costo histórico de cada venta.

## Bolsas, cajas y otros empaques — versión 0.5

La sección **Empaques** permite crear tipos como «Bolsa transparente 12×20», «Caja regalo» y «Etiqueta personalizada», con stock inicial, costo por unidad y mínimo de reposición. Las compras de empaque se registran desde esta sección: proveedor, fecha, unidades, total pagado y recibido/por recibir.

**En pedidos:** abre el pedido y presiona **Empaque**. Asigna hasta 3 tipos de empaque con cantidades por pedido (por ejemplo 1 caja + 1 bolsa). Las unidades se **reservan** mientras el pedido está Por hacer, Imprimiendo o Impreso; pasan a **utilizadas** al marcar Por entregar o Entregado; un pedido Cancelado no mantiene reservas.

**En cotizaciones:** puedes elegir opcionalmente un empaque y su cantidad para incluir su costo en la ganancia estimada. Debes asignarlo al pedido por separado después de crearlo.

**Datos:** compras, tipos de empaque y asignaciones se guardan en una hoja oculta **PiVe Empaques** dentro del Google Sheets conectado, creada solo al registrar el primer empaque. No altera el Catálogo, Ventas, Filamento ni las fórmulas originales. En DEMO los registros se guardan solo durante esa sesión.

**Costos:** el sistema calcula el costo medio por unidad a partir del stock inicial y compras recibidas. Al asignar empaque al pedido, guarda el costo unitario de ese momento para su estimación; el tablero y el Estado de Resultado web muestran la **ganancia ajustada estimada** con el costo de esos empaques, pero **la ganancia y el diezmo originales de Google Sheets aún no descuentan ese costo**. No debes considerar la planilla original conciliada hasta integrar o revisar este costo en su contabilidad. Los empaques comprados forman inventario: para evitar doble cuenta, no vuelvas a ingresarlos como «Otros gastos» si ya se reconocerán como costo cuando se usen en un pedido.

**Compras anteriores:** si ya compraste bolsas o cajas en el apartado Compras, registra su cantidad y costo en **Stock inicial** al crear el tipo de empaque. No vuelvas a introducir aquella compra como nueva compra en Empaques.

**Límites y precauciones:** no se concilian automáticamente compras de Insumos previas ni se descuentan directamente en «Compras». El valor medio considera el precio total pagado (sin conciliación de IVA crédito). El stock se calcula de acuerdo con el **estado actual** del pedido; al cancelar un pedido ya embalado, el sistema supone que el empaque se recuperó. Si no fue recuperado físicamente, registra la pérdida mediante un ajuste manual antes de confiar en el stock. La primera etapa usa una sola persona editando con una sola instancia Render para evitar colisiones.


## Productividad, rapidez y UX (v0.6)

Esta versión añade:
- **Pedidos guiados** por Producto → Cliente → Confirmación. Muestra una ganancia y stock estimados antes de guardar. Puede incluir un empaque opcional y reservarlo al crear el pedido.
- **Formularios contextuales**: si no existen empaques, ofrece crear uno desde la pantalla. No se crean compras sin antes registrar el tipo.
- **Catálogo visual**: fotos, variantes, favoritos del navegador, cotización y pedido directamente desde la tarjeta, y compartir descripción.
- **Producción**: cuatro etapas, fechas comprometidas, retrasos y avanzar un pedido con un botón.
- **Inventario general**: filamentos (gramos), empaques (unidades), mínimos y sugerencia de compra por costo promedio.
- **Cotizador por rentabilidad**: precio mínimo estimado y precio sugerido para margen configurable, con costo de empaque opcional.
- **Finanzas**: para los pedidos nuevos, registro oculto PiVe Costos con referencia del costo calculado al crearlos; el panel web utiliza esa referencia si está disponible y resta empaques asignados. Los cálculos antiguos siguen siendo estimaciones y el Estado de Resultado original no se reescribe.
- **Búsqueda universal**: productos, pedidos, clientes, filamentos y empaques; atajo Ctrl/Cmd+K.
- **Rapidez**: caché de lectura de 7 segundos en el servidor, invalidada con cada escritura; botón de recarga manual para forzar datos desde Sheets.
- **Clientes**: historial agregado por nombre, ventas totales y pagadas, contacto si está registrado, repetir el último pedido. No requiere ingresar clientes previamente.

**Borrador de pedido:** se guarda durante la sesión de la pestaña en sessionStorage del navegador. Se elimina al guardar con éxito. No contiene claves privadas, pero puede incluir datos del cliente; usa un dispositivo de confianza.

**Límites contables que siguen pendientes:** PiVe Costos guarda una *referencia* comercial al crear pedidos nuevos, no sustituye un libro mayor ni el FIFO histórico exacto. El Estado de Resultado de Google Sheets puede seguir recalculando pedidos antiguos; la conciliación fiscal y de IVA no está automatizada. Para un resultado contable certificado, hace falta una migración transaccional con costeo y conciliación. La aplicación sigue conectada a Google Sheets, no a PostgreSQL.

**Seguridad:** primero probar con la planilla ImpresionArt3D - PRUEBAS en Render. Nunca subir JSON de Google ni claves de Cloudinary a GitHub.


## Catálogo compacto y categorías (v0.7)

En **Catálogo** la vista principal muestra tarjetas pequeñas con **imagen, nombre, precio de venta, costo en CLP y categoría**. Para evitar el desplazamiento infinito aparecen **12 productos por página**, con botones Anterior/Siguiente. Buscar acepta nombres, códigos y nombres de variantes.

Los botones de categorías permiten filtrar por **Navidad, Juguetes, Templos, Iglesia, Decoración, Otros** y cualquier categoría personalizada. Los productos anteriores aparecen inicialmente en **Sin categoría**: esto es intencional para no clasificarlos sin confirmación del propietario.

Para clasificar un producto, toca su tarjeta, escribe o elige una categoría y pulsa **Guardar**. También puedes crear una categoría nueva escribiendo su nombre. Sus variantes heredan automáticamente la misma categoría. Desde la ficha se pueden ver los gramos, colores, precios, costos en pesos chilenos, editar recetas, cotizar y crear pedidos.

Los datos de clasificación quedan en la pestaña oculta **PiVe Categorías**, creada la primera vez que se clasifica un producto. No se modifican las fórmulas existentes en **Catálogo**, **Ventas** ni **Filamento**. Los filtros funcionan por navegador sin llamadas adicionales por cada tarjeta.

Cuando Render despliega la nueva versión, la actualización de la caché de la aplicación permite verla en el celular.

## Separación de Google Sheets: PostgreSQL/Supabase (etapa de migración segura)

Se dispone de un backend alternativo que **no necesita Google Sheets en tiempo de ejecución**. Contiene productos, pedidos, filamentos, empaques, pagos, gastos, categorías, variantes, ahorro y configuración eléctrica. Conserva el diseño y las rutas de la PWA. Por seguridad **no se activa automáticamente**: debe importarse y auditarse la información real antes del cambio.

### Paso 1. Preparar una base nueva

1. Crear un proyecto privado en [Supabase](https://supabase.com/), sin compartir credenciales por chat.
2. En **SQL Editor**, ejecutar `db/002-postgres-state.sql`. **No es necesario ejecutar `db/001-costing.sql` para este backend alternativo**; ese archivo es un prototipo previo de tablas normalizadas.
3. En **Render → Environment**, añadir sin exponer en el código:
   - `SUPABASE_URL` (URL HTTPS del proyecto).
   - `SUPABASE_SECRET_KEY` (clave **secret** nueva `sb_secret_...`, solo del servidor; jamás usar la publishable/anon key). Por compatibilidad también se admite `SUPABASE_SERVICE_ROLE_KEY` antigua mientras Supabase la mantenga.
4. Mantener `DEMO_MODE=false` y `DATA_BACKEND=sheets` en esta fase. Hacer una copia de seguridad de Google Sheets y descargar el respaldo JSON desde Configuración.

### Paso 2. Copiar y comparar antes de cambiar

En la app publicada, entrar como administrador a **Configuración → Migración a base de datos** y presionar **Copiar datos a PostgreSQL**. La app copia una sola vez el estado completo ya enriquecido con datos auxiliares. No borra ni cambia ninguna celda ni sustituye un registro existente en PostgreSQL. La aplicación sigue escribiendo en Sheets hasta el cambio de fuente.

Presionar **Comparar datos** para cotejar totales de productos, variantes, pedidos, compras, inventario, empaques, pagos, gastos y ahorro.

**Importante:** con `DATA_BACKEND=sheets`, los datos de producción pueden seguir cambiando después de la copia inicial. Detener temporalmente los cambios durante la migración, comparar de nuevo y comprobar los registros. Si la base ya contiene una copia, el asistente no la sobrescribe; para recortar una nueva copia desde cero hay que efectuar una operación de administración explícita en Supabase y conservar antes los respaldos.

### Paso 3. Activar y validar

Solo cuando la auditoría sea correcta, cambiar `DATA_BACKEND=postgres` en Render. Render realizará un nuevo despliegue, y la app leerá/escribirá el estado en PostgreSQL. Validar Inicio, Pedidos, Catálogo, Compras, Filamentos, Empaques, Finanzas, Ahorro y variantes con registros de prueba. Conservar Sheets como copia de solo lectura.

Para volver temporalmente a Sheets si la validación falla, restaurar `DATA_BACKEND=sheets` en Render; **los cambios hechos entretanto en PostgreSQL no vuelven automáticamente a Sheets** y requieren reconciliación manual. Por eso se recomienda ensayar primero en una instancia de pruebas o copia.

### Potencia y tarifa

Con PostgreSQL activo, la sección **Configuración → Electricidad de impresión** permite guardar:
- Potencia promedio de la Ender-3 V3 KE, expresada en watts.
- Tarifas en CLP/kWh, con fecha de vigencia e historial inmutable.
- Cada producto y variante utiliza sus horas existentes para calcular `potencia(W)/1000 × horas × tarifa`.
- El costo total de fabricación incluye filamento por gramos, empaques efectivamente asignados y electricidad. Los gastos generales se registran aparte.
- Los pedidos nuevos fijan el costo original al crearse y las alzas tarifarias no lo reescriben.
- No hay valores reales precargados de potencia o tarifa: se configuran según el caso.

### Alcances y límites de esta etapa

- La primera implementación guarda el estado de negocio como un documento JSONB versionado en `pive_state`. Supabase/PostgreSQL almacena el documento de forma durable. Las escrituras emplean comparación de revisión para evitar pérdidas por actualizaciones simultáneas. Una migración posterior puede normalizar cada dominio en tablas propias; los costos históricos ya se guardan por pedido en el documento.
- Los saldos importados son una fotografía del momento de migración. Los informes financieros originales de Sheets eran estimaciones, no contabilidad certificada; se deben conciliar antes de usarlos para efectos fiscales.
- Los IDs de filas antiguas se conservan para que la interfaz siga encontrando pedidos históricos. Para las altas nuevas se crean IDs compatibles, sin límite de la fila 205.
- La importación inicial no copia las credenciales y no elimina la planilla de origen.
- **No cambiar de base mientras haya pedidos o pagos actualizándose**, ni antes de comprobar el stock físico, los cobros, los costos históricos y la conciliación de empaques. El stock importado se recalcula desde compras, pedidos y mermas, por lo que las discrepancias de la planilla original deberán revisarse.
- Si la URL o credenciales de Supabase no están configuradas, la app seguirá funcionando en modo Sheets.
- Las imágenes permanecen alojadas en Cloudinary. Los enlaces de imagen importados se conservan y el backend PostgreSQL puede actualizar los enlaces cuando se suben imágenes nuevas.

## Compras → Empaques: vincular una compra existente

En el modo `DATA_BACKEND=postgres`, las compras de **Insumos** pueden vincularse con un tipo de empaque desde **Compras → Vincular a Empaques**. Esta acción:

- Mantiene la compra original, proveedor, fecha, monto y cuotas sin añadir un pago ni otro gasto.
- Solicita el **número real de bolsas o unidades** contenidas en el paquete comprado (la cantidad 1 de Compras puede representar un paquete con 50, 100 o más bolsas). No adivinarlo.
- Permite crear un tipo de empaque o seleccionar uno existente y registra una **recepción de inventario con la misma referencia de compra**.
- Calcula costo por unidad a partir del precio original y de las unidades reales.
- Evita enlazar dos veces la misma compra. Si se modifica **Recibido físicamente** en Compras, se refleja en el stock de Empaques.
- Permite asociar después un empaque a un producto o pedido sin duplicar el costo del material.

**Aviso:** Si ya habías cargado esas mismas bolsas como *stock inicial*, corrige/concílialo antes de vincularlas, de otro modo duplicarías las existencias. Esta primera versión permite asociar una compra de Insumos con **un tipo de empaque**; si una factura agrupa varios tipos de empaques, sepárala cuidadosamente en líneas antes de migrarla.

Para compras nuevas de empaques, sigue utilizando la sección Empaques; no registres la misma adquisición en Compras y Empaques por separado.

## Pedidos multiproducto y precios de venta (PostgreSQL)

En **Mis pedidos → Nuevo pedido**, un cliente puede comprar entre 1 y 15 artículos del catálogo, cada uno con:
- Producto o variante, colores, cantidad y **precio unitario acordado** independiente del precio del Catálogo.
- Un único número de pedido, estado, cliente, contacto, fecha comprometida y saldo por cobrar.
- Recargo opcional de urgencia en CLP aplicado **una vez** al total, con nota descriptiva.
- IVA calculado sobre el importe total (incluido el recargo cuando existe boleta).
- Stock de filamentos sumado por color de todas las líneas, empaques predeterminados consolidados por tipo y costos de producción históricos congelados.
- Costo y margen estimado por pedido, pagos y resumen mensual **sin generar ventas duplicadas**.

En cada pedido existente, **Editar precios** permite cambiar precios por producto y recargo sin modificar el Catálogo, los costos congelados ni los registros de otros pedidos. Se mantiene historial de importes; el total no puede quedar por debajo de abonos efectivamente registrados. Tampoco se permiten cambios a pedidos cancelados ni con diezmo marcado como entregado sin conciliación.

Compatibilidad: pedidos anteriores con solo `code`, `quantity` y `price` continúan siendo válidos; su precio también puede editarse. El modo Google Sheets conserva el formulario y comportamiento originales. El cambio no requiere migración SQL ni toca datos ya guardados.

**Limitación operativa actual:** el estado de avance sigue siendo del pedido completo, no por línea. Si se imprimen algunos artículos antes que otros, usa el detalle del pedido para describirlo hasta que se implemente seguimiento separado de ítems.

## Colores disponibles y cantidades mixtas

**Catálogo → Editar producto → Colores disponibles:** selecciona la paleta que los compradores pueden elegir (por ejemplo, Rojo, Amarillo y Blanco). La receta de material se define aparte: una esfera de 11 g tiene **un solo color de impresión** por unidad, aunque pueda fabricarse en diferentes colores. Si no se marca ningún color, todos los colores existentes en Inventario quedan disponibles. Las variantes de receta **LIBRE** heredan la paleta del producto principal; las variantes **FIJA** mantienen sus colores configurados. Los colores elegidos se validan también desde el servidor.

**Mis pedidos → Nuevo pedido:** por cada producto, introduce la cantidad (por ejemplo, tres esferas). En «¿Cómo quieres distribuir los colores?» elige:
- «Todas las unidades del mismo color» y selecciona Rojo para fabricar tres rojas.
- «Distintos colores dentro de esta cantidad», añade Rojo 1, Amarillo 1, Blanco 1. La suma debe ser exactamente la cantidad; el sistema registra tres sublíneas del **mismo pedido**, sin generar tres cobros.

La distribución está disponible para las recetas **LIBRE de un solo material/color por unidad**. Para un producto multicolor de varias partes, crea líneas adicionales con el mismo código y cantidades diferentes. El máximo es 15 combinaciones por pedido. Los pedidos antiguos se conservan sin modificación. En celulares, los recursos HTML, JS y CSS se revalidan al abrir la app para evitar servir durante una hora una versión antigua del formulario.


## Acceso remoto a impresora Creality Cloud (sin puente)

**Primera etapa, disponible en Producción:** una tarjeta de acceso al panel web de Creality Cloud para la Ender-3 V3 KE-053A. No requiere computador encendido, programa local ni abrir puertos a Internet. El usuario puede indicar un enlace HTTPS directo al panel (si no usa parámetros ni fragmentos de sesión); se guarda exclusivamente en el almacenamiento del navegador, no en PostgreSQL. Se puede restablecer dejando el campo vacío.

**Limitación visible en la interfaz:** esta primera etapa **no** sincroniza automáticamente temperaturas, progreso, estado o archivos en ImpresionArt3D. Son datos visibles **en Creality Cloud**, no en nuestro servidor. No afirmar "conectado en tiempo real" ni colocar métricas ficticias.

**Pendiente de una API segura/documentada:** la web de Creality Cloud usa autenticación de sesión; no se encontró un flujo público de OAuth delegado ni una API estable y documentada para consultar la impresora desde Render. No se recomienda copiar cookies, tokens ni contraseña de Creality a la app, GitHub o al chat, ni automatizar el inicio de sesión de una cuenta personal con scrapers frágiles. Una integración de lectura interna requerirá un canal autorizado y estable con renovación de credenciales y consulta de dispositivos, manteniendo todo secreto en el backend.

**Referencias externas para contexto:** documentación de Creality Cloud sobre Workbench y desarrollo del plugin Creality Cloud para Cura. La funcionalidad existente aquí es solo navegación a Creality Cloud.


## Fotografía impresa opcional e insumos adicionales

En **Empaques e insumos** crea un material con tipo **Insumo**. Ejemplo: **Papel fotográfico A4 brillante**. Indica el stock inicial solo si todavía no registraste esa compra; de lo contrario regístrala una sola vez desde Compras, luego utiliza **Vincular a Empaques** con clasificación **Insumo** y número total de hojas recibidas, o compra directamente desde Empaques e insumos sin volver a anotar el mismo pago. El costo medio por hoja sale de compras e inventario inicial.

En **Catálogo → Editar producto → Extra opcional para el cliente** elige ese insumo y configura:
- Nombre: **Fotografía impresa**.
- Consumo por fotografía en unidades de insumo: **1** si ocupas una hoja completa, o **0,25** si de una hoja A4 obtienes cuatro fotografías. Redondeo a cuatro decimales.
- Precio adicional por fotografía: una cantidad CLP o **0** si ya va incluida en el precio del producto.

En **Nuevo pedido**, la tarjeta del producto muestra cuántas unidades llevarán la foto. Si hay reparto por colores, la cantidad con foto se asigna dentro de **cada grupo de color**. Cuando nadie la pide, la cantidad queda en cero y no se reserva papel ni se cobra el adicional. La app aumenta el importe de la venta y registra por separado el costo del papel mediante el mismo mecanismo de existencias/reservas que los empaques. Los precios base del catálogo no cambian.

El costo adicional y el precio de venta se congelan en el pedido. **Editar bolsas** conserva las hojas de papel asignadas; **Editar pedido** permite modificar cuántos ejemplares llevan fotografía sin borrar las bolsas ya ajustadas. No se convierte la compra del papel en otro gasto al entregarlo. Los pedidos existentes no cambian retroactivamente.

Esta primera versión admite **un tipo de extra opcional por producto**. No administra la impresión física ni el diseño/recorte de las fotos. Si el papel consumido es fraccionario, registra cuántas unidades rinde cada hoja teniendo en cuenta tus cortes reales; para desperdicios, aún no hay un movimiento específico de merma de papel.

**Advertencia:** El precio del material por hoja no incluye automáticamente tinta fotográfica, mermas o el tiempo de manipulación. Puedes incorporar esos costos en el precio adicional o registrarlos por separado cuando corresponda.


## Experiencia unificada del taller (noviembre 2026)

La navegación principal se organiza en **seis módulos**, sin eliminar las rutas de los
doce apartados originales: Inicio, Ventas, Producción, Materiales, Finanzas y
Configuración. Los enlaces `#pedidos`, `#clientes`, `#catalogo`, `#filamentos`,
`#empaques`, `#compras`, `#ahorro` y demás rutas históricas siguen funcionando;
ahora aparecen como subpestañas de su módulo.

Mejoras activas:

1. **Menú por procesos** y subpestañas compatibles con móvil.
2. **Centro de Materiales** con alertas, reposición y accesos a compras/insumos.
3. **Producción Kanban** con movimiento entre columnas y selector de estado (alternativa accesible al arrastre).
4. **Nuevo pedido por tres pasos**: productos, cliente y confirmación. Los mismos validadores y cálculos originales siguen siendo la fuente de verdad.
5. **Productos personalizables**: hasta tres campos de texto, texto largo o fecha, opcionalmente obligatorios, guardados en cada artículo del pedido. **Estos campos descriptivos no añaden precio ni consumo automáticamente**; los extras cobrables siguen usando la sección de material opcional, que sí descuenta insumos.
6. **Buscador global** (Ctrl+K), ahora incluye compras y filamentos y admite acentos.
7. **Vista de tarjetas o tabla** intercambiable en pedidos, filamentos, compras y clientes; se recuerda por dispositivo, sin tocar el servidor.
8. **Inicio con tareas accionables** sobre entregas, cobros, compras y mínimos.
9. **Ficha de cliente** con historia, saldos y repetición de pedido. La identidad sigue siendo el nombre tal como figura en los pedidos, no un RUT.
10. **Finanzas con rentabilidad por producto**, estimada desde ventas y costos ya registrados. En pedidos de varios artículos la utilidad se distribuye proporcionalmente al subtotal de cada artículo; no es una liquidación tributaria.

**Persistencia y compatibilidad:** los nuevos campos de personalización se almacenan en el documento JSONB de PostgreSQL y en la instantánea del pedido, sin cambiar el esquema SQL ni modificar costos históricos. Los datos existentes sin campos nuevos se siguen leyendo. Las rutas de Sheets permanecen disponibles. Si se usa el backend Sheets, los nuevos campos editables de producto se ocultan hasta migrar a PostgreSQL.

**Revisión:** `npm test` comprueba referencias existentes, cálculos de stock y precios, navegación, fichas, tareas, búsqueda y campos personalizados. Los cambios nuevos de interfaz deben publicarse en Render solo después de superar CI.

## 8. Plantillas 3D y cola de impresión

La rama de trabajo del nuevo módulo añade **Producción → Plantillas 3D** para registrar plantillas estándar o personalizables, cargar archivos maestros STL/3MF en almacenamiento privado de Supabase y definir fuente, espesor, relieve, perfil de impresión y referencias XYZ de inicio y término del texto.

**Esta primera fase es de administración y preparación**, no es todavía un generador geométrico ni un laminador. No modifica la malla, no genera nombres STL personalizados ni G-code y no inicia impresiones. La cola requiere aprobación manual.

Requisitos: backend PostgreSQL/Supabase y variables privadas ya configuradas en Render. Los archivos se almacenan en el bucket privado `i3d-models`, con límite de 10 MB por archivo. La selección visual de los puntos sobre la malla, el motor geométrico Pacifico, el laminado y la integración autorizada de Creality Cloud se completarán después de validar los modelos maestros reales.

Consulta [docs/3d-studio.md](docs/3d-studio.md) para el alcance, seguridad y fases pendientes.
