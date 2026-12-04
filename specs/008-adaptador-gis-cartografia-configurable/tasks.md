# Tareas — Adaptador GIS configurable

**Insumos** [spec.md](spec.md) · [plan.md](plan.md) · [research.md](research.md)

- [X] T001 Declarar `VITE_GIS_TILE_URL`, `VITE_GIS_API_KEY` y `VITE_GIS_ATRIBUCION` en `.env.example` y crear `web/vite.config.js` con `envDir: '..'`. FR-001.
- [X] T002 Implementar proyección EPSG:3857, selección automática de zoom/tiles y reemplazo seguro de API key en `web/src/gis.js`. FR-002.
- [X] T003 Implementar `web/src/MapaGis.jsx` con tiles XYZ, superposición de polígonos/rutas/calor, zoom `+`/`-`, atribución y fallback automático a SVG, junto con estilos en `web/src/estilos.css`. FR-003.
- [X] T004 Integrar `gis` en `web/src/main.jsx`, `web/src/App.jsx` (`Mapa` de calor) y `web/src/vistas.jsx` (`Coordinacion` y `MisRutas`). FR-001, FR-003.
- [X] T005 Añadir pruebas unitarias reales de proyección, construcción de URL con API key, renderizado de tiles GIS y degradación `onError` en `tests/frontend-web.spec.tsx`. FR-004, SC-001.
- [X] T006 Verificar `npx tsc --noEmit`, `npx tsc -p tsconfig.test.json --noEmit`, `npm run build`, `npm run build:web`, `npm test` y E2E Chrome (`tests/interfaces-stitch.py`), registrando el resultado en `validacion.md`. SC-001, SC-002.
