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

```mermaid
flowchart LR
    navegador["Navegador"] --> pages["Cloudflare Pages"]
    navegador --> alb["AWS ALB y ACM"]
    pages --> alb
    alb --> api["NestJS en Fargate"]
    alb --> portal["Next.js en Fargate"]
    portal --> api
    api --> neon["Neon escritor y lector"]
    api --> redis["Upstash Redis"]
    api --> b2["Backblaze B2"]
    worker["Trabajador en Fargate"] --> neon
    worker <--> rabbit["CloudAMQP"]
    worker --> b2
    worker --> correo["Resend opcional"]
    acciones["GitHub Actions"] --> pages
    acciones --> alb
```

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

## Variables de GitHub y ejecución

Usa la [plantilla de entorno híbrido](../../.env.hibrido.example) para preparar
los valores. Completa una copia privada llamada `.env.hibrido` y traslada cada
bloque al panel indicado. Los workflows leen AWS Secrets Manager y los entornos
de GitHub. La copia local sirve de referencia y está excluida de Git.

Configura el entorno protegido `aws-hibrido` para la rama `sprint03-completo`.
Los roles de GitHub y ECS se mantienen separados. La confianza OIDC del rol de
despliegue debe limitar audiencia a `sts.amazonaws.com` y sujeto a
`repo:PoolDYer@241888157/entregableSPRINT01-jeanpoolkennerpalominomavila@1391663927:environment:aws-hibrido`.
Este repositorio usa identificadores inmutables en el sujeto OIDC. Si despliegas
desde otro repositorio, consulta su configuración de sujeto OIDC y usa sus
identificadores. Limita el entorno GitHub a la rama `sprint03-completo`.
El rol necesita los permisos del módulo Terraform, acceso acotado al prefijo
del estado de S3, publicación de imágenes, creación de tareas y `iam:PassRole`
para el rol de ejecución de ECS. Usa el cifrado predeterminado de Secrets Manager
o añade el permiso de descifrado de la clave personalizada al rol de ejecución.

La [política insertada de ejemplo](../../deploy/aws-hybrid/iam/permisos-github-sifitur.json)
usa la región Ohio, el stack `sifitur-hibrido` y el bucket
`sifitur-tfstate-pool`. Antes de adjuntarla, comprueba la cuenta, el ARN de
ACM y el nombre real del bucket. Comprueba la política en IAM y en el
primer despliegue. La confianza OIDC se configura por separado.

| Variable | Uso |
|---|---|
| `AWS_REGION` | Región del despliegue. Predeterminada `us-east-2`. |
| `AWS_EVAL_DOMAIN` | Dominio base controlado, con prefijo `evaluacion.`. |
| `SIFITUR_CONSOLE_URL` | Origen exacto HTTPS de Pages, sin barra final. |
| `AWS_ACM_CERTIFICATE_ARN` | Certificado regional emitido para API y portal. |
| `AWS_DEPLOY_ROLE_ARN` | Rol autorizado por OIDC. |
| `AWS_TF_STATE_BUCKET` | Bucket privado con versionado y cifrado. El workflow usa el prefijo `hybrid/`. |
| `AWS_SIFITUR_SECRET_ARN` | ARN del secreto JSON de conexiones y autenticación. |
| `AWS_HYBRID_STACK_NAME` | Nombre opcional. Predeterminado `sifitur-hibrido`. |
| `AWS_SEND_REAL_EMAIL` | Opcional. `false` por defecto. |

En los secretos de `aws-hibrido`, configura `AWS_EVAL_ADMIN_PASSWORD` para
Playwright, con la contraseña que se usó al inicializar `admin@sifitur.test`.
El JWT requiere al menos 24 caracteres y la contraseña de seed al menos 12.
Los secretos de la consola se configuran según la
[guía de Pages](../../deploy/cloudflare-pages/README.md).

Cada push a `sprint03-completo` inicia automáticamente **Despliegue híbrido de
SIFITUR** y **Consola SIFITUR en Cloudflare Pages** para el mismo SHA. El primero
publica imágenes en ECR, aplica Terraform y migra PostgreSQL antes de actualizar
las tareas. El segundo compila y publica la consola. Comprueba que ambos jobs
terminen correctamente en GitHub Actions; `workflow_dispatch` queda disponible
para reintentar un despliegue.

Cuando los tres puntos estén listos, ejecuta **Pruebas remotas de SIFITUR
híbrido** manualmente o con el marcador `[pruebas-hibrido]`. Descarga el
artefacto del SHA con Playwright y el resultado de k6.
k6 usa el escenario de lectura de 20 solicitudes por segundo durante cinco
minutos, sobre el directorio de evaluación. Para la prueba de escalado consulta
el número de tareas y las métricas de ECS durante una ejecución autorizada. Los
logs están en `/ecs/<nombre-del-stack>/` en CloudWatch.

El artefacto de pruebas identifica el SHA de la corrida. Conserva el resumen de
despliegue para relacionar los resultados con las imágenes probadas. Las
variables y secretos protegidos de `aws-hibrido` y `cloudflare-pages` deben
estar configurados para que las publicaciones automáticas puedan completarse.

## Configuración por proveedor

- [ACM](../../deploy/aws-hybrid/acm/README.md)
- [Cloudflare Pages](../../deploy/cloudflare-pages/README.md)
- [Neon](../../deploy/aws-hybrid/neon/README.md)
- [Upstash](../../deploy/aws-hybrid/upstash/README.md)
- [CloudAMQP](../../deploy/aws-hybrid/cloudamqp/README.md)
- [Backblaze B2](../../deploy/aws-hybrid/backblaze/README.md)
- [Resend](../../deploy/aws-hybrid/resend/README.md)
- [OpenStreetMap](../../deploy/aws-hybrid/openstreetmap/README.md)
- [OSRM](../../deploy/aws-hybrid/osrm/README.md)

## Crédito AWS y cuotas

El perfil usa una sola puerta de entrada HTTP y limita el escalado a dos
tareas por servicio. AWS puede facturar tareas Fargate, balanceador,
IPv4 públicas, imágenes, registros, secretos y tráfico. Revisa los
productos aplicables de tu crédito en la consola y estima el periodo de
la prueba. Las dependencias externas tienen cuotas independientes. El
perfil distribuye lecturas en Neon. La conmutación automática de un
escritor PostgreSQL bajo fallo requiere evidencia del perfil completo.
