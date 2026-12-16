# Estudio 3D de ImpresionArt3D

## Alcance de esta primera entrega

El módulo «Plantillas 3D» añade un espacio administrativo para registrar modelos maestros y sus parámetros de personalización. Está diseñado para avanzar por fases sin tocar las recetas comerciales, pedidos históricos, inventario ni finanzas.

Incluye:
- Registro de plantillas estándar o personalizables.
- Carga de archivos maestros STL/3MF en el bucket privado de Supabase Storage `i3d-models`.
- Parámetros por plantilla: fuente (Pacifico por defecto), espesor base, relieve adicional, perfil de impresora y campos permitidos al cliente.
- Coordenadas de referencia XYZ para el punto A (inicio) y punto B (término) del nombre.
- Cola administrativa de trabajos con transiciones controladas: Pendiente de revisión → Aprobado → Listo para laminar → Pendiente de envío.
- Sin inicio de impresión automático ni envío a la impresora.

## Requisitos de despliegue

- `DATA_BACKEND=postgres`.
- `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (o `SUPABASE_SERVICE_ROLE_KEY`) configuradas en Render.
- La primera carga crea el bucket privado `i3d-models` si todavía no existe.
- Límite de archivo: 10 MB por STL/3MF.
- Los archivos no se guardan en el filesystem efímero de Render.

## Parámetros de texto

El punto A y el punto B son referencias geométricas que se almacenan con la plantilla. En esta fase se introducen como coordenadas XYZ y una descripción legible. La selección interactiva directamente sobre la superficie del modelo todavía no está disponible: requiere cargar y visualizar la malla en un editor 3D.

El espesor y relieve se guardan como parámetros declarativos. No se modifica todavía la malla ni se genera un STL personalizado. Tampoco se debe interpretar el registro de una plantilla como una validación de que las letras estén conectadas.

## Pendiente antes de producción automática

1. Incorporar los archivos maestros reales y comprobar orientación, escala, unidades y geometría.
2. Construir el motor geométrico que convierta Pacifico a curvas, adapte el texto entre A/B, lo proyecte sobre la superficie y una sólidos con operaciones booleanas.
3. Añadir validaciones de trazos mínimos, islas, tolerancias y conexión con el borde/hoja/campana.
4. Incorporar un laminador ejecutable en un servicio de trabajo persistente y verificar perfiles exactos de la Ender-3 V3 KE y PLA.
5. Verificar un mecanismo oficial y autorizado de Creality Cloud para cargar G-code y solicitar impresión remota. Hasta entonces, el envío automático está desactivado.

## Seguridad

- Todos los endpoints pasan por la autenticación y protección CSRF existentes.
- Los modelos se almacenan en un bucket privado.
- No se almacenan contraseñas ni tokens de Creality en el frontend.
- Ningún cambio de estado de la cola inicia una impresión.
