# Despliegue híbrido de SIFITUR

Este perfil despliega la consola en Cloudflare Pages y ejecuta el portal, la
API y el trabajador de actas en AWS. Los datos, el caché y la cola usan
servicios externos. Las pruebas se ejecutan en GitHub Actions. El
[perfil AWS completo](despliegue-aws.md) sigue disponible para los escenarios
que requieren alta disponibilidad de la base.

| Componente | Proveedor | Configuración principal |
| --- | --- | --- |
| Consola React y CDN | Cloudflare Pages | Orígenes de la API y el portal, dominio de Pages |
| API NestJS, Swagger y portal Next.js | ECS Fargate, ALB y ACM | Una tarea inicial y escalado hasta dos por servicio |
| Trabajador Node.js | ECS Fargate | Una tarea separada y la URL AMQPS del broker |
| PostgreSQL | Neon | Conexiones TLS del escritor y la réplica de lectura |
| Caché | Upstash | URL Redis TLS |
| Mensajería | CloudAMQP Little Lemur | URL AMQPS como secreto |
| Evidencias y actas | Backblaze B2 | Bucket privado y clave de aplicación limitada al bucket |
| Correo | Resend | Activación opcional con remitente verificado |
| Cartografía y rutas | OpenStreetMap y OSRM | URLs y atribución inyectadas al compilar |
| Registro, secretos y logs | ECR, Secrets Manager y CloudWatch | Imágenes por SHA, secreto regional y grupos de logs |
| CI/CD y pruebas | GitHub Actions, Jest, Playwright y k6 | Artefactos asociados al SHA del entorno |

## Orden de activación

1. Elige el dominio de evaluación, por ejemplo `evaluacion.sifitur.example.org`.
   En AWS se usan `api.<dominio>` y `portal.<dominio>`. Si usas un subdominio
   para Pages, puedes emplear `consola.<dominio>`. También puedes elegir el
   origen HTTPS `pages.dev` y declararlo en la API.
2. Crea las dependencias que falten en Neon, Upstash y CloudAMQP. Obtén las
   URLs TLS del escritor, lector, Redis y RabbitMQ. Conserva el bucket
   privado de Backblaze B2. Prepara un entorno con datos ficticios.
3. Solicita y valida en el DNS el certificado regional de ACM. Prepara
   el bucket privado para el estado Terraform, el rol OIDC que autoriza tu
   repositorio y el secreto de aplicación en Secrets Manager. El
   [contrato de variables](../../specs/011-despliegue-hibrido-aws/contracts/configuracion.md)
   enumera las claves que lee cada proceso. Resend y el modo de correo real
   son opcionales.
4. Publica las imágenes, ejecuta la migración y configura los CNAME de
   API y portal al nombre DNS del ALB. Publica la consola en Cloudflare
   Pages con las URLs definitivas. El origen de consola publicado debe
   coincidir con el origen permitido por CORS en la API.
5. Comprueba los tres puntos HTTPS y abre `/docs` en el origen de la API.
   Ejecuta el flujo de inspección, acta y consulta QR. Después genera
   la evidencia de lectura, caché y escalado del entorno de evaluación.

## Crédito AWS y cuotas

El perfil usa una sola puerta de entrada HTTP y limita el escalado a dos
tareas por servicio. AWS puede facturar tareas Fargate, balanceador,
IPv4 públicas, imágenes, registros, secretos y tráfico. Revisa los
productos aplicables de tu crédito en la consola y estima el periodo de
la prueba. Las dependencias externas tienen cuotas independientes. El
perfil distribuye lecturas en Neon. La conmutación automática de un
escritor PostgreSQL bajo fallo requiere evidencia del perfil completo.
