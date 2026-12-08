# Upstash Redis

Crea una base **Redis Free** y copia la URL TCP TLS `rediss://…`, con credencial y puerto de tu instancia. Guarda la URL como `REDIS_URL` en Secrets Manager. En Upstash, copia el valor de **Connect → TCP**, que empieza con `rediss://`. La URL **REST** empieza con `https://` y el cliente Redis de la API la rechaza. El perfil permite TCP 6379 para el servicio Redis. El adaptador de SIFITUR usa el protocolo Redis y se apoya en PostgreSQL si la caché falla.

En el entorno de prueba consulta dos veces el directorio con el mismo filtro nuevo. El encabezado `X-Sifitur-Cache` debe mostrar `FALLO` al cargar y `ACIERTO` al repetir dentro del TTL. `SIN_REDIS` indica que se usó la ruta sin caché.

[Precios y cuota](https://upstash.com/pricing/redis)
