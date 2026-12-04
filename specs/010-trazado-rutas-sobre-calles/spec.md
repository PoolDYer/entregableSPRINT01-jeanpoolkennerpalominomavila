# Especificación funcional — Trazado de rutas sobre calles

**Rama** 010-trazado-rutas-sobre-calles  
**Fecha** 2026-12-04  
**Estado** Aprobada para planificación  
**Solicitud** Mostrar las rutas de visitas siguiendo la red vial y respetando el orden y dirección de sus puntos; nombrar la entrega con el formato numerado y en minúsculas separado por guiones que aparece en la referencia.

## Escenarios de usuario y pruebas

### US1 — Ver recorridos alineados con la red vial (P1)

Como inspector, quiero que el recorrido entre mis visitas siga las calles en el orden asignado para identificar por dónde desplazarme sin que la línea atraviese manzanas.

**Prueba independiente** Con una secuencia de al menos dos visitas sobre calles distintas, comprobar que la geometría dibujada contiene los giros de la red vial y conserva las visitas en el mismo orden. Si el servicio vial falla, las visitas permanecen visibles y no se dibuja una diagonal que sugiera un trayecto válido.

1. Dado un mapa con visitas georreferenciadas y un servicio de rutas disponible, cuando se abre la vista Mapa, entonces el trazo sigue calles entre las visitas en el orden recibido y conserva un marcador con el nombre de cada visita.
2. Dado que las visitas se recorren en sentido distinto, cuando se solicita la ruta, entonces el trazo respeta ese orden y no reordena las paradas.
3. Dado que el servicio vial no responde o no encuentra un recorrido, cuando se muestra el mapa, entonces se conservan los marcadores y sus nombres y se informa que el trazo vial no está disponible, sin conectar los puntos con líneas rectas.
4. Dado que un inspector abre Mis Rutas en modo Lista, cuando una ruta asignada tiene visitas georreferenciadas, entonces ve también un mapa georreferenciado debajo de la secuencia de visitas sin tener que cambiar a Mapa GPS.

### US2 — Configurar la fuente de trazado y conservar el formato de entrega (P2)

Como desarrollador, quiero configurar el servicio de rutas desde el entorno y mantener los artefactos Spec Kit con nombres numerados, descriptivos, en minúsculas y separados por guiones.

**Prueba independiente** Configurar una URL de servicio de rutas, verificar que se construye una solicitud en el orden de las visitas y revisar que la carpeta de la entrega usa el siguiente número consecutivo y el estilo del ejemplo.

1. Dado `VITE_GIS_ROUTING_URL` configurado o el servicio público predeterminado, cuando se muestra una ruta, entonces se obtiene geometría vial en formato GeoJSON.
2. Dado que no hay teselas GIS disponibles, cuando el servicio vial responde, entonces el esquema SVG local muestra la geometría vial y las visitas; las funciones existentes de polígonos y calor mantienen su fallback.

### US3 — Ver el mapa público de una ficha QR (P2)

Como ciudadano, quiero ver la ubicación registrada del prestador en un mapa de calles para reconocer el lugar y comprobar que coincide con la dirección pública.

**Prueba independiente** Abrir una ficha QR válida con coordenadas públicas y comprobar que el mapa centra un marcador en esas coordenadas; cuando falten coordenadas, la ficha conserva la dirección sin mostrar una ubicación inventada.

1. Dado un prestador con coordenadas públicas válidas, cuando se abre su ficha QR, entonces se muestra un mapa de calles centrado en su ubicación y un marcador, con atribución del proveedor.
2. Dado que la proyección pública no contiene coordenadas válidas, cuando se abre la ficha QR, entonces no se muestra un punto aproximado ni se altera la dirección declarada.

### Casos límite

- Una ruta con cero o una visita no requiere consultar un servicio de rutas.
- Coordenadas inválidas, URL de servicio vacía, respuestas no exitosas o geometrías vacías no producen líneas rectas engañosas.
- Una ruta con muchas visitas conserva el orden original y el texto de cada etiqueta.

## Requisitos

### Requisitos funcionales

- **FR-001.** En modo ruta, dibujar la geometría vial devuelta por el servicio de rutas para todos los puntos válidos, en el orden de la secuencia asignada.
- **FR-002.** Permitir configurar la URL base del servicio de rutas mediante `VITE_GIS_ROUTING_URL`, con una URL predeterminada compatible con OSRM y perfil de conducción vial.
- **FR-003.** Conservar los marcadores y etiquetas de visita sobre el recorrido, tanto con teselas GIS como sobre el esquema SVG local.
- **FR-004.** Ante ausencia o fallo del servicio vial, no dibujar segmentos rectos entre visitas; mostrar los puntos y un estado accesible que explique el fallo.
- **FR-005.** Mantener el nombre de la carpeta de la especificación con el patrón `<número de 3 dígitos>-<descripción en minúsculas separada por guiones>`.
- **FR-006.** Mostrar un mapa georreferenciado de la ruta asignada en Mis Rutas junto a la lista de visitas; el conmutador Mapa GPS puede ampliar el mapa y la vista debe seguir disponible en pantallas móviles.
- **FR-007.** Mostrar en la ficha pública QR un mapa de calles con marcador en las coordenadas públicas válidas del establecimiento y atribución visible; omitir el mapa si no existen coordenadas válidas.

### Entidades clave

- **Ruta vial** Lista ordenada de coordenadas devuelta por el servicio de rutas para conectar las visitas siguiendo la red vial.
- **Visita** Punto geográfico con etiqueta visible, mantenido en el orden operativo asignado.
- **Configuración de rutas GIS** URL base del servicio de rutas, independiente de la URL del proveedor de teselas.

## Criterios de éxito

- **SC-001.** Con una respuesta vial válida, la línea visible usa la geometría vial completa y no la unión directa entre coordenadas de visita.
- **SC-002.** Las etiquetas y marcadores siguen visibles y ordenados aunque el servicio vial falle.
- **SC-003.** Cuando no se obtiene geometría vial válida, la interfaz no muestra una línea recta entre visitas.
- **SC-004.** La entrega Spec Kit usa un directorio `010-trazado-rutas-sobre-calles` con el estilo solicitado.
- **SC-005.** Al abrir Mis Rutas en modo Lista, el mapa de calles y la secuencia de visitas aparecen en la misma pantalla; al cambiar a Mapa GPS, el mapa ocupa el área principal.
- **SC-006.** La ficha QR válida incluye un mapa centrado en las coordenadas registradas y una atribución visible; sin coordenadas, no se inventa una ubicación.

## Supuestos

- Se usa la operación Route de OSRM, que acepta coordenadas ordenadas y devuelve geometría GeoJSON; el endpoint puede sustituirse por uno propio compatible.
- La red vial y el modo de conducción los determina el servicio configurado. La API pública predeterminada puede no estar disponible en todo momento.
- Las coordenadas y el orden de visitas existentes son la fuente de verdad para los extremos y la secuencia del recorrido.
