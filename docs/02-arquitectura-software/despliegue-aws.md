# Despliegue de SIFITUR en AWS

Los dos perfiles ejecutan la consola, el portal, la API, PostgreSQL, caché,
RabbitMQ y el trabajador en la nube. Las evidencias y las actas se guardan en
Backblaze B2 mediante la API S3. Resend es opcional en el entorno de evaluación.
GitHub Actions ejecuta las pruebas sin depender del equipo del usuario.

| Perfil | Qué demuestra | Facturación |
| --- | --- | --- |
| Demo EC2 | Flujos completos, Swagger, DNS y HTTPS, caché, mensajería y actas con un trabajador separado | Una VM, disco y dirección pública. Solo puede quedar a US$0 si la configuración y el uso están cubiertos por el plan o los créditos de la cuenta. |
| Evaluación distribuida | CDN, escalado de la API y el portal, réplica de lectura y recuperación de PostgreSQL, además de las funciones de la demo | Usa recursos facturables. Estima y autoriza el gasto antes de ejecutar el workflow de despliegue. |

El perfil EC2 concentra los servicios en una sola VM. El entorno de evaluación
distribuido usa servicios administrados y cubre la topología de alta
disponibilidad. La cobertura de código, los objetivos de latencia y los tiempos
de recuperación se acreditan con resultados del entorno ejecutado.

## 1. Demo en una sola EC2

1. Elige una instancia Linux con Docker Engine, Compose v2 y espacio para las
   imágenes y datos. Consulta qué tamaños, EBS e IPv4 están cubiertos por tu
   plan. Para compilar todo en la VM, dimensiona el equipo según la memoria que
   necesite Next.js.
2. Apunta tres registros DNS a la dirección de la instancia. Con un dominio de
   demostración `evaluacion.demo.example.org`, crea
   `consola.evaluacion.demo.example.org`, `portal.evaluacion.demo.example.org`
   y `api.evaluacion.demo.example.org`. Permite TCP 80 y 443 para Caddy. Limita
   el acceso administrativo al mecanismo de administración de la instancia.
   El certificado TLS se obtiene automáticamente cuando los registros resuelven y los
   puertos son accesibles.
3. En la instancia, clona `sprint03-completo`. Copia
   `deploy/aws/.env.demo.example` a `.env.aws-demo`. Limita los permisos del
   archivo a tu usuario. Configura el dominio, el email para TLS, las claves de
   B2 restringidas al bucket y dos contraseñas de servicio alfanuméricas
   aleatorias. Define `JWT_SECRET` con al menos 24 caracteres y
   `ADMIN_PASSWORD` con al menos 12.
4. Desde la raíz del repositorio ejecuta lo siguiente.

   ```bash
   docker compose --env-file .env.aws-demo -f compose.aws-demo.yml build api portal edge
   docker compose --env-file .env.aws-demo -f compose.aws-demo.yml up -d --no-build
   docker compose --env-file .env.aws-demo -f compose.aws-demo.yml ps
   ```

La migración termina antes de que arranquen la API y el trabajador. La primera
ejecución crea `admin@sifitur.test` con `ADMIN_PASSWORD`. Los volúmenes del host
conservan PostgreSQL y RabbitMQ. Este Compose instala el proxy Caddy en EC2.
El CDN y el escalado de la rúbrica se comprueban con el perfil distribuido.

## 2. Evaluación distribuida con Terraform

- Red VPC con tres zonas para los recursos de datos y dos zonas para ECS y el
  balanceador. Una NAT por zona de aplicación mantiene la salida de Fargate
  hacia B2, Resend y los servicios de AWS.
- RDS PostgreSQL 16 con respaldo Multi-AZ y una réplica de lectura separada.
  Los puntos de conexión se asignan a `DATABASE_URL` y `DB_LECTURA_URL`.
- ElastiCache Valkey con dos nodos, TLS y conmutación automática. Amazon MQ
  RabbitMQ con clúster de tres zonas, AMQPS y una cola de cuórum.
- ECS Fargate con dos tareas de API, dos de portal y dos de trabajador. La API
  y el portal pueden escalar hasta cuatro tareas por uso de CPU. CloudWatch
  guarda logs y métricas.
- Route 53 y ACM para los tres subdominios. S3 con acceso privado y CloudFront
  para la consola. ALB con TLS 1.3 y AWS WAF para portal y API. El tráfico interno
  entre ALB y las tareas usa HTTP en la VPC.
- El repositorio ECR conserva imágenes con el SHA del commit. El pipeline
  ejecuta migraciones y el seed inicial como una tarea ECS antes de cambiar
  los servicios.

### Recursos previos

1. El responsable de la cuenta AWS habilita una región con al menos tres zonas
   disponibles y Amazon MQ RabbitMQ 4.3 en `mq.m7g.large`. Para estimar los
   costos incluye Fargate, RDS, Valkey, MQ, ALB, WAF, ECR, CloudWatch, NAT,
   direcciones IPv4, almacenamiento, Route 53 y transferencia.
2. Usa una **zona pública existente** de Route 53. El dominio de despliegue
   empieza por `evaluacion.`, por ejemplo `evaluacion.sifitur.example.org`.
   Confirma que el DNS de tu institución delega la zona si corresponde.
3. Crea un bucket de S3 **separado** para el estado de Terraform, privado, con
   cifrado y versionado, en la región del entorno. El estado contiene datos
   sensibles, incluida la contraseña generada para RabbitMQ. El workflow usa
   el bloqueo nativo de S3.
4. Guarda un secreto JSON en AWS Secrets Manager en esa misma región, con
   `JWT_SECRET`, `ADMIN_PASSWORD`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`,
   `S3_ACCESS_KEY` y `S3_SECRET_KEY`. Usa las claves de un bucket privado de
   **pruebas**. Si habilitas Resend, incluye `RESEND_API_KEY` y `EMAIL_FROM`.
   Usa el cifrado predeterminado de Secrets Manager o concede también los
   permisos de descifrado en la clave KMS al rol de ejecución.
5. Crea un proveedor OIDC para GitHub con audiencia `sts.amazonaws.com`.
   Limita el rol de despliegue al sujeto
   `repo:PoolDYer/entregableSPRINT01-jeanpoolkennerpalominomavila:environment:aws-evaluacion`.
   En GitHub, restringe ese entorno a la rama `sprint03-completo`. El rol
   necesita permisos para administrar los recursos declarados en
   `infra/aws/`, operar el bucket de estado y su archivo de bloqueo, publicar
   imágenes en ECR, ejecutar y consultar la tarea de migración, y pasar el rol
   de ejecución de ECS. Las políticas de la organización pueden requerir que
   el equipo de AWS cree previamente los roles vinculados a servicios.

### GitHub Actions

En **Settings → Environments → aws-evaluacion**, agrega estas variables:

| Variable | Valor |
| --- | --- |
| `AWS_REGION` | Región del entorno, por ejemplo `us-east-1` |
| `AWS_STACK_NAME` | Opcional. Valor por defecto `sifitur-evaluacion` |
| `AWS_EVAL_DOMAIN` | Nombre base, sin esquema ni barra |
| `AWS_ROUTE53_ZONE_ID` | ID de la zona DNS pública |
| `AWS_SIFITUR_SECRET_ARN` | ARN del secreto de aplicación |
| `AWS_TF_STATE_BUCKET` | Nombre del bucket privado de estado |
| `AWS_DEPLOY_ROLE_ARN` | ARN del rol que acepta la identidad OIDC |
| `AWS_SEND_REAL_EMAIL` | `false` por defecto. Usa `true` con un remitente de pruebas verificado. |

En **Environment secrets**, configura `AWS_EVAL_ADMIN_PASSWORD` con la
contraseña del administrador de prueba si vas a ejecutar Playwright. Debe
coincidir con la contraseña usada durante el primer seed. Cambiar el secreto
después de que exista la cuenta requiere actualizar la contraseña de la cuenta.

Solo tras revisar los costos, ejecuta **Despliegue AWS de evaluación** desde
**Actions** en `sprint03-completo`. GitHub habilita el botón manual cuando el
archivo del workflow existe en la rama predeterminada. Si aún trabajas solo
en la rama del sprint, publícale un commit con el marcador `[deploy-aws]`.
Un push común deja el trabajo de despliegue omitido. El workflow prepara ECR, publica las
imágenes, aplica Terraform, migra la base, publica la consola y comprueba los
tres puntos de entrada. Si el deploy falla, consulta Actions y
`/ecs/<nombre>/migrations` en CloudWatch. Conserva el backend de estado para
poder actualizar o retirar el entorno. Los snapshots retenidos y los recursos
fuera de Terraform deben incluirse al revisar la facturación al finalizar.

## 3. Pruebas y evidencia de la rúbrica

- El workflow **Verificación SIFITUR** ejecuta la compilación y Jest con
  integración y cobertura en GitHub Actions. Revisa los cuatro indicadores de
  cobertura del commit evaluado.
- **Pruebas de SIFITUR en AWS** se puede ejecutar después de desplegar cualquiera
  de los dos perfiles. Para la demo EC2 configura `AWS_EVAL_DOMAIN` y
  `AWS_EVAL_ADMIN_PASSWORD` en el entorno de GitHub. Si el botón manual aún
  no aparece, publica un commit con el marcador `[pruebas-aws]`. El workflow ejecuta
  Playwright sobre los tres subdominios y k6 sobre el directorio público con
  20 solicitudes por segundo durante cinco minutos. Descarga el artefacto
  `evidencia-aws`. El script nominal de lectura y escritura se conserva como
  prueba de laboratorio y puede ejecutarse en un entorno aislado de CI.
- Para el punto 8, exporta de CloudWatch las gráficas de CPU y cantidad de
  tareas, más los eventos de escalado de ECS. Invocar k6 no garantiza que se
  alcance el umbral de CPU. Documenta la carga aplicada y el comportamiento
  observado de la API y el portal.
- Para el punto 9, verifica la réplica de solo lectura desde la VPC y guarda
  `ReplicaLag` y la evidencia de consultas. Mide la recuperación del escritor
  en una prueba de failover autorizada con datos ficticios. La réplica de
  lectura descarga consultas; el standby Multi-AZ recupera el escritor.
- Para los puntos 10 y 11, registra DNS y TLS, una respuesta de CloudFront al
  pedir un archivo estático y dos consultas iguales a la API pública. Guarda
  la evidencia de un acierto en caché.
- Los puntos de entrada usan `https://consola.<dominio>`,
  `https://portal.<dominio>` y `https://api.<dominio>/docs`. La salud de la
  API está en `https://api.<dominio>/api/v1/salud`.

Documentación de referencia: [EC2 Free Tier](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html),
[planes de AWS](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html),
[calculadora de precios](https://calculator.aws/) y
[OIDC de GitHub Actions en AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws).
