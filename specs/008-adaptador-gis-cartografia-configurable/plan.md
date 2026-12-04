# Plan de implementación — Adaptador GIS configurable

**Fecha** 2026-12-04 · **Especificación** [spec.md](spec.md)

## Resumen

Habilitar la capa cartográfica externa configurable (`VITE_GIS_TILE_URL`, `VITE_GIS_API_KEY`, `VITE_GIS_ATRIBUCION`) en los mapas de la consola operativa (`Coordinacion`, `MisRutas` e `Indicadores`) con proyección Web Mercator exacta, controles de zoom, atribución obligatoria y degradación automática al esquema SVG local conforme a ADR-004.

## Contexto técnico

- **Frontend:** React 19 + Vite 6 (`web/`).
- **Configuración:** `.env.example` + `web/vite.config.js` (`envDir: '..'`).
- **Pruebas:** Jest 29 + `@testing-library/react` (`jsdom`) y Playwright Chrome E2E.

## Comprobación constitucional

| Principio | Evidencia |
|---|---|
| **I. Especificar antes de implementar** | Spec Kit (`008-adaptador-gis-cartografia-configurable`) completo antes de editar código. |
| **II y IV. Independencia y continuidad** | Si no hay proveedor GIS configurado o fallan los tiles, las operaciones de rutas, operativos y reportes siguen operando sobre SVG local. |
| **V. Sin credenciales en el repositorio** | `.env.example` solo declara claves vacías; el operador configura su `.env` local. |

## Archivos a crear o modificar

- `.env.example` — Variables `VITE_GIS_TILE_URL`, `VITE_GIS_API_KEY`, `VITE_GIS_ATRIBUCION`.
- `web/vite.config.js` — `envDir: '..'`.
- `web/src/gis.js` — Proyección EPSG:3857, cálculo de rejilla de tiles y formateo seguro de URL con API key.
- `web/src/MapaGis.jsx` — Componente visor XYZ + capa vectorial SVG con zoom y fallback automático.
- `web/src/main.jsx`, `web/src/App.jsx`, `web/src/vistas.jsx`, `web/src/estilos.css` — Inyección de configuración GIS y estilos del visor.
- `tests/frontend-web.spec.tsx` — Pruebas unitarias reales de `gis.js` y `MapaGis` en `Coordinacion`, `MisRutas` e `Indicadores`.
