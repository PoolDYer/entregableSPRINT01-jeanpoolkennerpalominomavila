# Especificación funcional — Adaptador GIS configurable para Operativos, Rutas e Indicadores

**Rama** 008-adaptador-gis-cartografia-configurable  
**Fecha** 2026-12-04  
**Estado** Aprobada para planificación  
**Solicitud** Habilitar la integración con proveedor GIS productivo de cartografía base (RC06 / ADR-004) configurable mediante variables de entorno, manteniendo degradación verificable hacia el esquema SVG local.

## Escenarios de usuario y pruebas

### US1 — Configuración de proveedor GIS y credenciales desde `.env` raíz (P1)

Como operador o desarrollador, quiero configurar `VITE_GIS_TILE_URL`, `VITE_GIS_API_KEY` y `VITE_GIS_ATRIBUCION` en `.env` (siguiendo `.env.example`) para conectar un proveedor GIS con clave API o servidor propio de tiles en `web/`.

**Prueba independiente** Definir `VITE_GIS_TILE_URL` y `VITE_GIS_API_KEY` en entorno Vite y verificar que `web/vite.config.js` carga el `.env` de la raíz del repositorio y construye URLs XYZ válidas sustituyendo `{z}`, `{x}`, `{y}`, `{s}` y `{key}`/`{apiKey}` o añadiendo el parámetro `key`.

1. Dado un `.env` en la raíz del proyecto con `VITE_GIS_TILE_URL` y `VITE_GIS_API_KEY`, cuando se inicia o compila `web/`, entonces la configuración llega a `App` y se activa la capa cartográfica base en los mapas operativos.
2. Dado `VITE_GIS_TILE_URL` vacío o sin configurar, entonces los mapas utilizan directamente el esquema SVG local sin emitir peticiones externas fallidas.

### US2 — Visualización cartográfica real en Coordinación, Mis Rutas e Indicadores (P1)

Como coordinador o inspector, quiero ver los polígonos de sectores operativos (`Coordinacion`), las visitas numeradas de mi ruta (`MisRutas`) y los focos de informalidad (`Indicadores`) superpuestos con proyección Web Mercator exacta sobre los tiles del proveedor GIS, con controles de zoom, atribución legal y fallback automático ante fallo de red.

**Prueba independiente** Renderizar `Coordinacion`, `MisRutas` y `Indicadores` (`Mapa`) en Jest/`jsdom` con configuración GIS simulada y verificar cálculo de tiles `{z}/{x}/{y}`, sustitución de API key, controles de zoom (`+`/`-`), atribución visible y conmutación automática a modo de respaldo SVG ante error de carga (`onError`).

1. Dado un polígono de operativo, una lista de visitas georreferenciadas o un GeoJSON `FeatureCollection` de indicadores, cuando `gis.url` está configurado, entonces se renderizan los tiles XYZ centrados en las coordenadas, la superposición vectorial alineada en Web Mercator, controles de zoom y la barra de atribución del proveedor.
2. Dado un fallo en la carga de tiles externos (`onError`), entonces el visor conserva íntegramente el polígono, ruta o mapa de calor sobre el esquema SVG de respaldo sin interrumpir la operación de coordinación ni inspección (ADR-004).

### Casos límite

- Coordenadas de un solo punto (sin ancho de caja) o polígono vacío.
- Proveedor GIS con `{s}` (subdominio), `{key}` / `{apiKey}` / `{token}` incrustado o parámetro query externo.
- Sin conectividad o cuota agotada del proveedor GIS: degradación inmediata a esquema SVG conservando accesibilidad y pruebas E2E.

## Requisitos

### Requisitos funcionales

- **FR-001.** Declarar `VITE_GIS_TILE_URL`, `VITE_GIS_API_KEY` y `VITE_GIS_ATRIBUCION` en `.env.example` y configurar `envDir: '..'` en `web/vite.config.js`.
- **FR-002.** Implementar utilidades puras de proyección Web Mercator (`EPSG:3857`) y construcción de URL de tiles XYZ (`web/src/gis.js`).
- **FR-003.** Implementar componente reutilizable `MapaGis` (`web/src/MapaGis.jsx`) integrado en `Plano` (`Coordinacion` y `MisRutas`) y `Mapa` (`Indicadores`) preservando etiquetas `aria-label` existentes, controles de zoom, atribución y fallback automático a SVG ante ausencia o fallo de tiles.
- **FR-004.** Incorporar pruebas unitarias reales en Jest para proyección Mercator, construcción de URL con API key, renderizado de tiles GIS, controles de zoom y degradación ante `error` en imagen.

### Entidades clave

- **Configuración GIS (`gis`):** `{ url, apiKey, atribucion }` leída en `web/src/main.jsx` desde `import.meta.env`.
- **Capa de tiles XYZ + superposición vectorial (`MapaGis`):** Cuadrícula de mosaicos 256×256 en EPSG:3857 y capa SVG alineada para polígonos, polilíneas de ruta y puntos de calor.

## Criterios de éxito

- **SC-001.** Todos los escenarios unitarios de `gis.js`, `MapaGis`, `Coordinacion`, `MisRutas` e `Indicadores` aprueban en `npm test`.
- **SC-002.** `npm run build`, `npm run build:web`, `npx tsc --noEmit` y el recorrido Chrome E2E (`py tests/interfaces-stitch.py`) continúan aprobando sin regresiones.

## Supuestos

- El usuario aporta sus propias credenciales/URL del proveedor GIS en `.env` (sin almacenar claves reales en `.env.example` ni en el código fuente, cumpliendo Constitución Principio V).
