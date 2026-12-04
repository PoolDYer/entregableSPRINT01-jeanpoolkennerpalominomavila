# Perfil de despliegue de SIFITUR en Render

## Perfil gratuito de demostración

La raíz del repositorio usa `render.yaml` para la demostración gratuita: consola
estática, portal Next.js, API NestJS, PostgreSQL Free y Key Value Free. La API
es pública y ejecuta migraciones/seed al iniciar. Para las tareas del outbox,
activa un procesador dentro de la API; el correo se simula y no se envía. La
consola usa teselas públicas de OpenStreetMap.

Este perfil omite el gateway/WAF, RabbitMQ y el trabajador separado. Las tareas
de actas se procesan en la misma instancia gratuita de API. Configura las claves
de Backblaze B2 para poder guardar y consultar evidencias. Es solo para pruebas:
los servicios gratuitos pueden dormir o reiniciarse, Redis puede perder su
caché y PostgreSQL Free expira a los 30 días con el límite vigente de 1 GB.

En Render, crea un Blueprint desde la rama `sprint03-completo`, usando el
`render.yaml` de la raíz. El grupo de secretos genera `JWT_SECRET`; completa
`ADMIN_PASSWORD`, `S3_ACCESS_KEY` y `S3_SECRET_KEY` en el formulario de Render.
No añadas claves al repositorio. El usuario inicial es `admin@sifitur.test`.

La topología institucional completa, de pago, se conserva en
[`render-production.yaml`](../../render-production.yaml); solo úsala cuando
quieras desplegar esa arquitectura y hayas revisado sus costos.

## Perfil completo de pago

Este perfil lleva a Render la arquitectura cliente-servidor descrita en
[estilo-arquitectonico.md](estilo-arquitectonico.md) y
[arquitectura-inicial.md](arquitectura-inicial.md). No convierte los módulos
del backend en microservicios: los módulos NestJS siguen compilándose y
desplegándose juntos.

## Correspondencia de componentes

| Arquitectura documentada | Servicio en el perfil Render | Conexión |
|---|---|---|
| Consola institucional y portal React | Sitio estático `sifitur-consola` | React/Vite; llama al gateway por HTTPS. Render distribuye los archivos estáticos por su CDN. |
| Portal ciudadano Next.js | Servicio web `sifitur-publico` | Next.js SSR; consulta el padrón por la API pública del gateway. |
| CDN, gateway y WAF | Borde HTTPS de Render + `sifitur-gateway` | El borde de Render administra el certificado TLS. El contenedor NGINX + OWASP CRS inspecciona y reenvía solicitudes al backend privado. |
| Backend modular sin estado | Servicio privado `sifitur-api` | Una aplicación NestJS con dos instancias detrás del gateway. No expone la API directamente a Internet. |
| PostgreSQL primaria y continuidad | Render Postgres `sifitur-postgres` | PostgreSQL 16, standby de alta disponibilidad y réplica de lectura. |
| Redis | Render Key Value `sifitur-redis` | Caché privada y reconstruible a partir de PostgreSQL. |
| Cola durable | Servicio privado `sifitur-rabbitmq` | RabbitMQ con disco persistente; solo el trabajador accede a su red y credenciales. |
| Trabajador | Background Worker `sifitur-worker` | Ejecuta `dist/worker.js` para actas y notificaciones fuera del proceso HTTP. |
| Evidencias S3 | Almacén S3 compatible externo | Se configura mediante variables secretas. LocalStack permanece solo para desarrollo. |
| Correo institucional | Resend o SMTP externo | Mailpit permanece solo para desarrollo; configurar remitente y credenciales en Render. |

## Configuración incluida

El archivo [render-production.yaml](../../render-production.yaml) define los servicios,
variables, migraciones, réplica de lectura, standby de alta disponibilidad y
almacenamiento persistente de RabbitMQ. `Dockerfile.gateway` usa la imagen
NGINX + OWASP CRS y `Dockerfile.rabbitmq` conserva la versión mayor de RabbitMQ
del laboratorio.

La API escucha en `0.0.0.0` y en el puerto de Render. La consola y el portal
usan la URL HTTPS del gateway; `WEB_URL` y `PUBLIC_URL` delimitan CORS. Las
migraciones se ejecutan antes del despliegue y el usuario administrador se crea
una sola vez mediante el hook inicial. El trabajador construye su URL AMQP a
partir del hostname privado y de las credenciales compartidas; `AMQP_URL` sigue
disponible para el laboratorio local.

## Variables que debe completar el operador

Render genera `JWT_SECRET` y la contraseña de RabbitMQ. Durante la creación del
Blueprint se solicitan `ADMIN_PASSWORD`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY`, `RESEND_API_KEY` y `EMAIL_FROM`; no se guardan
en Git. En B2, crea previamente un bucket privado y restringe la clave de
aplicación a ese bucket. Render usa `S3_AUTO_CREATE_BUCKET=false`, para que una
clave de aplicación no necesite crear buckets. El adaptador conserva el
cifrado AES-256 compatible con B2. Los valores de S3 y Resend deben
corresponder a cuentas externas reales. Las claves de mapas, si se usan, se
configuran en el sitio estático y deben restringirse por dominio en su
proveedor.

Si el nombre de un servicio ya está ocupado y Render asigna otra URL, se deben
actualizar las URLs `*.onrender.com` usadas por `VITE_API_URL`, `VITE_PUBLIC_URL`,
`API_URL`, `WEB_URL` y `PUBLIC_URL` antes de publicar los frontends.

## Alcance y diferencias de plataforma

Este Blueprint asigna servicios a todos los roles lógicos del diagrama; no es
un perfil gratuito. La API privada,
el worker, RabbitMQ con disco, Next.js SSR, PostgreSQL con alta disponibilidad
y su réplica requieren recursos de pago; el plan gratuito no aloja esta
topología completa. La alta disponibilidad de Postgres requiere además un
workspace Pro y un plan de base de datos compatible. Render muestra el costo
vigente al crear o sincronizar los recursos; no sincronizar el Blueprint sin
revisar esos cargos.

Render termina TLS en su borde gestionado antes de que la solicitud llegue al
gateway NGINX/OWASP CRS. La documentación general sitúa la terminación TLS en
el gateway; ese detalle físico cambia en Render, aunque el backend continúa
privado y el WAF se conserva. Además, este Blueprint crea un nodo RabbitMQ con
disco durable y una instancia Redis de caché; no configura clúster ni réplica
para esos dos servicios. Por eso representa la topología funcional, pero aún
no la redundancia completa de todos los nodos. Si la terminación TLS debe
ocurrir estrictamente en NGINX y Redis/RabbitMQ deben ser redundantes, se
requiere infraestructura administrable o proveedores externos que soporten
esas capacidades.

Este perfil no habilita datos reales ni sustituye la validación institucional
del proveedor de almacenamiento, correo, copias de seguridad, dominios, reglas
de red y requisitos de privacidad antes de producción.
