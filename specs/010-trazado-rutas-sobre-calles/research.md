# Investigación — Trazado de rutas sobre calles

## Decisión: solicitar geometría al servicio de rutas

- **Decisión:** Usar la operación Route compatible con OSRM, con coordenadas ordenadas en la URL, `geometries=geojson`, `overview=full` y `steps=false`. Exponer la URL base en `VITE_GIS_ROUTING_URL` y conservar un endpoint público de demostración como valor predeterminado.
- **Motivo:** Los tiles raster solo muestran calles como píxeles; no contienen geometría consultable para ajustar una línea en el navegador. El servicio de rutas retorna la secuencia de coordenadas que sigue la red vial y admite múltiples waypoints conservando su orden.
- **Alternativas consideradas:** Conectar puntos con líneas rectas (es el comportamiento actual y atraviesa manzanas); aproximar direcciones con segmentos ortogonales (no conoce la geometría real de las calles); exigir un servicio GIS de teselas vectoriales (no es compatible con el proveedor XYZ raster configurable existente).
- **Fuente primaria:** [Documentación de la operación Route de OSRM](https://project-osrm.org/docs/v5.24.0/api/#route-service).
- **Límite operativo:** El endpoint de demostración sirve para desarrollo; producción debe configurar un servidor OSRM propio o un proveedor de rutas con contrato compatible y atribución adecuada.

## Decisión: degradación sin ruta engañosa

- **Decisión:** Mantener los puntos y sus etiquetas. Si la solicitud falla, mostrar un estado accesible y no dibujar una línea entre ellos.
- **Motivo:** Una recta no representa el trayecto por calles, por lo que no debe presentarse como ruta válida.
