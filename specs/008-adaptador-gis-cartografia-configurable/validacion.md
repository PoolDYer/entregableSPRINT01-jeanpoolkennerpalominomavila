# Validación de entrega — Adaptador GIS configurable

**Fecha** 2026-12-04  
**Especificación** [spec.md](spec.md) · **Plan** [plan.md](plan.md) · **Tareas** [tasks.md](tasks.md)

## Capacidad habilitada

- **Variables raíz cargadas en Vite:** `web/vite.config.js` fija `envDir: '..'` para leer `.env` del directorio raíz del proyecto, donde `.env.example` declara `VITE_GIS_TILE_URL`, `VITE_GIS_API_KEY` y `VITE_GIS_ATRIBUCION`.
- **Motor cartográfico EPSG:3857 (`web/src/gis.js` + `web/src/MapaGis.jsx`):**
  - Proyecta polígonos de operativos (`Coordinacion`), rutas y visitas numeradas (`MisRutas`) y focos de informalidad (`Indicadores`) sobre mosaicos XYZ 256×256 con controles de zoom (`+`/`-`) y barra de atribución.
  - Soporta `{z}`, `{x}`, `{y}`, `{s}` y `{key}`/`{apiKey}`/`{token}` (o parámetro `?key=` automático).
  - Mantiene degradación automática al esquema SVG local si `VITE_GIS_TILE_URL` está vacío o si algún tile falla al cargar (`onError`).

## Verificaciones

- `npx tsc --noEmit`, `npx tsc -p tsconfig.test.json --noEmit`, `npm run build`, `npm run build:web`, suite completa Jest (`JEST_INTEGRACION=1`, `9/9` suites, `61/61` pruebas) y Chrome E2E (`py tests/interfaces-stitch.py`, `13` vistas) ejecutados y verificados tras el último cambio.
