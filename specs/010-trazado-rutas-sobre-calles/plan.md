# Plan de implementación — Trazado de rutas sobre calles

**Fecha** 2026-12-04 · **Especificación** [spec.md](spec.md)

## Resumen

Cambiar la capa de rutas para solicitar una geometría vial al servicio de enrutamiento y dibujar sus giros en el mapa, conservando los marcadores y nombres de las visitas. Configurar el servicio con `VITE_GIS_ROUTING_URL`. Cuando falle, mantener las visitas visibles y ocultar la línea directa actual.

## Contexto técnico

- Frontend React 19 + Vite en `web/`.
- `web/src/MapaGis.jsx` dibuja la superposición SVG y ya proyecta coordenadas a EPSG:3857 mediante `web/src/gis.js`.
- `web/src/vistas.jsx` proporciona los puntos de Mis Rutas y su esquema SVG local.
- Las teselas cartográficas y el servicio de rutas se configuran por separado.
- El servicio OSRM Route acepta coordenadas ordenadas y entrega geometría GeoJSON completa. El perfil predeterminado es `driving`; una instancia OSRM propia compatible puede reemplazar la URL.

## Comprobación constitucional

| Principio | Evidencia |
|---|---|
| I. Especificar antes de implementar | Esta entrega tiene spec, plan, tareas y guía de aceptación antes del cambio de código. |
| II. Independencia modular | La consulta de rutas se encapsula en el componente GIS; no cambia dominio, persistencia ni contratos REST. |
| IV. Integridad y continuidad | Un fallo de enrutamiento conserva los marcadores y no presenta una conexión recta como recorrido vial. |
| V. Evidencia reproducible | La guía indica cómo revisar el orden, giros de calle y estado de error en el mapa. |

## Diseño

1. Ampliar la configuración GIS del frontend con `routingUrl`, alimentado por `VITE_GIS_ROUTING_URL` y con una URL OSRM de demostración como predeterminada.
2. En `MapaGis`, solicitar la geometría ordenada solo en modo ruta y con al menos dos coordenadas válidas. Cancelar solicitudes anteriores al cambiar de ruta y validar que la respuesta contenga una LineString GeoJSON utilizable.
3. Proyectar cada coordenada devuelta con el mismo `proyectar` de EPSG:3857 que se usa para teselas. Dibujar esa línea y conservar sobre ella los marcadores con sus títulos/nombres.
4. No usar la polilínea de visita a visita si la ruta está cargando, falla o no produce geometría. Informar el estado con texto accesible.
5. Cuando no hay teselas o estas fallan, el modo ruta conserva un fallback SVG con la geometría vial y los marcadores; otros modos conservan el fallback existente.
6. En Mis Rutas, mantener un mapa georreferenciado visible bajo la lista de paradas en modo Lista, como en la pantalla de Stitch; Mapa GPS conserva la vista ampliada.
7. En la ficha QR pública, incrustar un mapa OpenStreetMap acotado a las coordenadas que ya expone la proyección pública, con marcador y atribución. Omitirlo ante coordenadas ausentes o inválidas.

## Archivos

- `.env.example` — documentar la URL de rutas independiente de teselas.
- `web/src/main.jsx` — inyectar `VITE_GIS_ROUTING_URL`.
- `web/src/MapaGis.jsx` — obtener, validar y dibujar la geometría de calles; fallback vial y estado accesible.
- `web/src/estilos.css` — estilo de espera/error si se requiere.
- `web/src/vistas.jsx` — retirar del fallback la unión recta entre visitas y mantener etiquetas.
- `web/src/vistas.jsx` — mostrar también el mapa de ruta bajo las visitas cuando el inspector está en modo Lista.
- `publico/app/qr/[id]/page.js` y `publico/app/estilos.css` — añadir mapa centrado con marcador, enlace externo y presentación adaptable.
- `specs/010-trazado-rutas-sobre-calles/` — plan, investigación, tareas y escenarios de aceptación.

## Riesgos

- El endpoint público de demostración puede tener límites o interrupciones; la URL debe cambiarse por una instancia propia o autorizada para despliegues de producción.
- Las coordenadas deben estar cerca de calles transitables para el perfil elegido; si no, OSRM puede devolver `NoRoute` o no encontrar la ruta.
- La vista usa las teselas configuradas, que pueden proceder de otra fuente que la red vial del enrutador; la configuración debe mantener fuentes y atribuciones compatibles.

## Validación de aceptación

- Revisar una ruta con dos o más paradas y confirmar giros sobre calles entre los puntos.
- Confirmar que se respeta la secuencia y se conserva el nombre de cada visita.
- Forzar una respuesta sin ruta y confirmar que solo quedan los puntos con un aviso, sin una diagonal.
- Revisar el fallback sin teselas y el modo de polígonos para asegurar que su degradación anterior se mantiene.
