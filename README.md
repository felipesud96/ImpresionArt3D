# ImpresionArt3D · Plataforma de gestión (empresa PiVe)

**Nombre comercial: ImpresionArt3D. Nombre de empresa: PiVe.** Aplicación web en español de Chile para gestionar el negocio de impresión 3D. Une la interfaz compacta del artefacto `PiVe · Gestión.html` con el **motor de Google Sheets de PiVe_mejorado**, sin obligarte a editar celdas desde el teléfono.

**Estado:** versión unificada funcional, **validada en modo de demostración** y preparada para GitHub/Render. **Todavía no se ha desplegado en una cuenta de Render ni conectado a tu planilla real**. Para pasar a real debes configurar tus credenciales privadas y activar el registro auxiliar desde Configuración.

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

## 7. Límites conocidos de esta versión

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
