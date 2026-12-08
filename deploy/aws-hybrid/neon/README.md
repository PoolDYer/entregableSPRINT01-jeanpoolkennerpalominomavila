# Neon PostgreSQL

Crea un proyecto de evaluación y una réplica de lectura en la misma rama. Añade las cadenas de conexión TLS completas al secreto JSON regional de AWS como `DATABASE_URL` y `DB_LECTURA_URL`. Usa el endpoint directo de escritura para la tarea de migración. La aplicación valida el modo de solo lectura y la revisión requerida antes de consultar allí. Si el lector está suspendido, atrasado o fuera de línea, la API consulta la primaria.

Desde una sesión de evaluación conectada directamente al lector, comprueba `SHOW transaction_read_only;` y la fila de `revision_publica`. Para demostrar que la aplicación usó ese origen, usa las métricas del cómputo de lectura y una consulta de directorio con filtro nuevo para evitar una respuesta en caché. La réplica comparte almacenamiento y acredita distribución de lecturas.

[Conexión](https://neon.com/docs/connect/connect-from-any-app) · [Réplicas](https://neon.com/docs/introduction/read-replicas)
