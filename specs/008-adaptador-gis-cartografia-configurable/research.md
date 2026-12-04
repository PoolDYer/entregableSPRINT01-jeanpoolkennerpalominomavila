# Investigación técnica — Adaptador GIS configurable

## 1. Carga de variables de entorno desde la raíz del monorepo

- **Hallazgo:** Vite ejecuta el servidor de desarrollo y compilación dentro del workspace `web/`, por lo que sin `web/vite.config.js` busca archivos `.env` únicamente en `web/` e ignora el `.env` de la raíz del repositorio (donde `.env.example` documenta todas las variables).
- **Decisión:** Crear `web/vite.config.js` con `envDir: '..'` y documentar `VITE_GIS_TILE_URL`, `VITE_GIS_API_KEY` y `VITE_GIS_ATRIBUCION` en `.env.example`.

## 2. Proyección EPSG:3857 y compatibilidad sin red ni dependencias extra

- **Decisión:** Implementar funciones puras de proyección Web Mercator (`web/src/gis.js`) y un visor XYZ sin dependencias npm externas (`web/src/MapaGis.jsx`), soportando:
  - Plantillas estándar `{z}/{x}/{y}`, subdominios `{s}` (`a`/`b`/`c`), y credenciales mediante `{key}` / `{apiKey}` / `{token}` o query `?key=...`.
  - Controles de zoom (`+` / `-`), atribución legal del proveedor (`© ...`) y degradación automática (`onError`) al esquema SVG local en `Coordinacion`, `MisRutas` e `Indicadores` (`Mapa`).
- **Justificación:** Evita agregar dependencias de terceros que requieran parches CSS/JS en `jsdom` o conflictos de SSR/build, manteniendo pruebas determinísticas en Jest y fidelidad geométrica exacta sobre tiles XYZ reales.
