# Comportamiento de PostgreSQL y Redis

## Modelo y persistencia

Las migraciones crean claves foráneas para actores y expedientes, una clave
única de operación para inspecciones, una clave de destinatario/documento/fecha
para avisos y un outbox. Las escrituras se hacen en la primaria. La inspección
confirmada, su auditoría y la tarea durable se guardan en una sola transacción.
El trabajador registra la emisión, el hash del PDF y su aviso en otra. El trigger
impide `UPDATE`, `DELETE` y `TRUNCATE` de la bitácora.

La [captura PostgreSQL](calidad-local.json) registra PostgreSQL 16.16,
1 207 prestadores y 13 documentos en el momento de la inspección. El volumen de
la base fue 9 772 055 bytes. El plan `EXPLAIN (ANALYZE, BUFFERS)` de un QR
por clave encontró una fila y registró 0,244 ms de ejecución y 3,506 ms de
planificación. Son tiempos de la consulta aislada, sin HTTP ni serialización.

## Estrategia de caché

Cache-aside consulta Redis por versión de publicación, día de Lima y clave de
búsqueda. El TTL es 60 segundos. La versión se cambia dentro de la transacción
de padrón. Tras confirmar una revocación, las consultas nuevas usan otra clave.
Redis acelera la consulta de la proyección. La versión autoritativa se comprueba
contra PostgreSQL para que una indisponibilidad de Redis no afecte la corrección.

La prueba HTTP obtuvo `ACIERTO` en la segunda lectura y 404 tras una revocación.
La prueba de contingencia obtuvo 200 y `SIN_REDIS` al apuntar una instancia
a un puerto sin Redis. La réplica se probó con WAL real. Se pausó la reproducción,
se confirmó la revocación en primaria, se comprobó que la réplica aún mostraba
formalidad y se recibió 404 por contingencia a la primaria. [Evidencia de réplica](replica.json)

## Costos y capacidad

El [muestreo de carga](recursos-carga.jsonl) registra CPU y memoria de PostgreSQL
y Redis, además de memoria y CPU acumulada de la API. La [restauración](recuperacion.json)
registra el tamaño de cada objeto de prueba. k6 registra las solicitudes y los
bytes transmitidos. Los recursos son de laboratorio y no tienen una factura
institucional asociada.

| Recurso | Magnitud para presupuesto | Estimación mensual |
|---|---|---|
| API, portales y trabajador | Instancias y horas encendidas | Horas por instancia × tarifa horaria |
| PostgreSQL primaria y réplica | Horas, respaldos y GB efectivos | Cómputo + GB de datos y respaldo |
| Redis | Instancias y memoria reservada | Horas × tarifa de la capacidad seleccionada |
| RabbitMQ | Instancias, almacenamiento de cola y operaciones | Horas + almacenamiento + cargos por mensajes |
| S3 | GB-mes, PUT/GET y salida | GB-mes × tarifa + solicitudes + transferencia |
| Red, observabilidad y correo | GB de salida, retención y envíos | Volumen × tarifa de cada servicio |

Se mantiene pendiente comparar el dimensionamiento con un proveedor, una región
y un presupuesto aprobados. La prueba corta de objetos no estima el volumen real
de fotografías ni el período institucional de retención.
