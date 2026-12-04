# Guía rápida — Trazado de rutas sobre calles

## Preparación

1. Ejecutar la aplicación web con la configuración GIS habitual.
2. `VITE_GIS_ROUTING_URL` usa por defecto `https://router.project-osrm.org/route/v1/driving`. Para un servicio propio, configurar esa variable en el `.env` raíz con una URL base compatible con OSRM Route, por ejemplo `https://servidor-rutas/route/v1/driving`.
3. Mantener la URL de teselas y su atribución configuradas de forma independiente.

## Escenarios de aceptación

1. Abrir **Mis Rutas** y confirmar que, en modo **Lista**, el mapa de calles y el recorrido georreferenciado aparecen debajo de las visitas.
2. Elegir **Mapa GPS** y confirmar que el mapa queda como vista principal.
3. Confirmar que la línea sigue las calles e incluye sus giros, que los marcadores coinciden con las visitas y que los nombres aparecen en los marcadores.
4. Confirmar que la línea conecta las visitas en el orden mostrado en **Lista**.
5. Probar una URL de rutas inaccesible: los marcadores y nombres permanecen visibles, aparece un aviso y no aparece una línea recta entre paradas.
6. Repetir sin teselas GIS: el fallback SVG conserva la geometría vial cuando el servicio de rutas responde.
7. Abrir una ficha QR con coordenadas válidas y confirmar que su mapa de calles centra el marcador y muestra la atribución © OpenStreetMap contributors.
8. Abrir una ficha QR sin coordenadas válidas y confirmar que no aparece un mapa que sugiera una ubicación aproximada.
