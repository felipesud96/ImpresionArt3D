# Agente del taller

Pequeño programa que corre en un **Raspberry Pi (o PC) siempre encendido**, en la misma red que tu impresora.
Solo hace conexiones salientes hacia la app (no abres puertos ni expones la impresora a Internet).

## Qué hace
1. Pregunta a la app por solicitudes aprobadas y descarga el 3MF (adorno + nombre).
2. Lo lamina con tu laminador y sube el G-code a la impresora (Moonraker).
3. Deja el estado en **"Listo en la impresora"**. Nunca inicia solo.
4. Cuando en la app pulsas **"Cama libre · iniciar impresión"**, inicia la impresión y avisa cuando termina (el pedido pasa a *Impreso*).

## Puesta en marcha
1. En Render agrega la variable `AGENT_TOKEN` (texto largo y aleatorio, mínimo 24 caracteres, p. ej. `openssl rand -hex 24`).
2. En el Raspberry instala Node 20+ y copia esta carpeta `agent/`.
3. Prepara el laminador (OrcaSlicer u otro con línea de comandos) con tu perfil de la Ender-3 V3 KE, PLA 0,4 mm.
4. Ejecuta:

```bash
export APP_URL=https://tu-app.onrender.com
export AGENT_TOKEN=el-mismo-token-de-render
export MOONRAKER_URL=http://192.168.1.50:7125
export SLICER_CMD='orca-slicer --slice 0 --load-settings "/home/pi/perfil/maquina.json;/home/pi/perfil/proceso.json" --load-filaments /home/pi/perfil/filamento.json --outputdir {outdir} {input}'
node agent/workshop-agent.mjs
```

`{input}` y `{outdir}` los reemplaza el agente. Para dejarlo siempre activo usa un servicio `systemd` con `Restart=always`.

## Importante
- **Probar primero con la impresora vacía**: el comando del laminador depende de tu versión de OrcaSlicer; ajústalo hasta que genere un `.gcode`.
- La impresora debe tener Moonraker accesible (puerto 7125, o 4408 según tu firmware).
- Si algo falla, el trabajo queda "Con error" en la app y puedes reintentarlo.
