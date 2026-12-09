# Sprint 03 — Arquitectura y stack tecnológico

## Diagrama de arquitectura actualizado

Los límites agrupan el sistema por capa. El proveedor de alojamiento se indica dentro de cada componente. Las flechas continuas muestran comunicación de ejecución; las discontinuas muestran DNS, entrega y configuración.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"background": "#f4f7fb", "primaryTextColor": "#152536", "lineColor": "#243b53", "edgeLabelBackground": "#ffffff", "clusterBkg": "#e9eff6", "clusterBorder": "#52677d", "fontSize": "20px", "fontFamily": "Arial"}, "flowchart": {"curve": "linear", "nodeSpacing": 48, "rankSpacing": 68}}}%%
flowchart LR
  subgraph personas["Usuarios"]
    admin["Personal institucional<br/>Navegador"]
    ciudadano["Ciudadanos y prestadores<br/>Navegador"]
  end

  subgraph dnsedge["BOUNDARY · DNS Y BORDE PÚBLICO"]
    domain["Spaceship<br/>Registro auraperu.shop"]
    dns["Cloudflare DNS<br/>Zona auraperu.shop<br/>CNAME para api.*, portal.* y consola.*"]
    pages["Cloudflare Pages + CDN<br/>Consola institucional<br/>React 19 · TypeScript · Vite 6"]
  end

  subgraph frontend["BOUNDARY 1 · FRONTEND"]
    portal["AWS ECS Fargate<br/>Portal público y del administrado<br/>Next.js 15 · React 19 · Node.js 22"]
  end

  subgraph backend["BOUNDARY 2 · BACKEND · AWS"]
    alb["Application Load Balancer<br/>Reglas por host · HTTPS/TLS"]
    acm["AWS Certificate Manager<br/>Certificado TLS"]
    vpc["AWS VPC<br/>2 subredes · Internet Gateway<br/>tablas de rutas · Security Groups"]
    api["ECS Fargate · API REST<br/>Node.js 22 · TypeScript · NestJS 10<br/>Express · JWT/RBAC · Swagger/OpenAPI"]
    worker["ECS Fargate · Worker<br/>Node.js 22 · TypeScript<br/>procesa trabajos y genera PDF"]
    migrations["ECS Fargate · tarea de migración<br/>Node.js · migrar.cjs"]
  end

  subgraph data["BOUNDARY 3 · DATOS Y ALMACENAMIENTO"]
    pg["Neon PostgreSQL<br/>Base primaria · TLS"]
    replica["Neon PostgreSQL<br/>Réplica de lectura · TLS"]
    redis["Upstash Redis<br/>Caché · TLS"]
    rabbit["CloudAMQP RabbitMQ<br/>Cola durable · AMQPS"]
    b2["Backblaze B2<br/>Bucket privado · API compatible con S3"]
  end

  subgraph geo["BOUNDARY · SERVICIOS GEOGRÁFICOS"]
    osm["OpenStreetMap<br/>Teselas del mapa"]
    nominatim["Nominatim<br/>Geocodificación de direcciones"]
    osrm["OSRM<br/>Cálculo de rutas"]
    maptiler["MapTiler<br/>alternativa opcional de teselas"]
  end

  resend["Resend<br/>correo real opcional"]

  subgraph ops["BOUNDARY · ENTREGA Y OPERACIÓN"]
    github["GitHub · sprint03-completo"]
    actions["GitHub Actions<br/>OIDC · Terraform · Docker · Wrangler"]
    ecr["AWS ECR<br/>Imágenes Docker por SHA"]
    tfstate["Amazon S3<br/>Estado remoto Terraform"]
    secrets["AWS Secrets Manager<br/>URLs y credenciales privadas"]
    logs["AWS CloudWatch<br/>Logs de API, portal y worker"]
  end

  admin -->|HTTPS: carga consola| pages
  pages -->|El navegador llama API por HTTPS| alb
  ciudadano -->|HTTPS: abre portal| alb
  alb -->|Host api.*| api
  alb -->|Host portal.*| portal
  portal -->|HTTPS · API REST| api
  dns -.->|Resuelve consola| pages
  dns -.->|CNAME api.* y portal.* al DNS del ALB| alb
  domain -.->|Delegación del dominio| dns
  acm -.->|Certificado en listener HTTPS| alb
  vpc -.->|Red y aislamiento de tareas| alb
  vpc -.->|Subredes y Security Groups| api
  vpc -.->|Subredes y Security Groups| portal
  vpc -.->|Subredes y Security Groups| worker

  api -->|SQL · escritura, auditoría y outbox · TLS| pg
  api -->|SQL · lecturas y reportes · TLS| replica
  api -->|Redis/RESP · caché · TLS| redis
  api -->|HTTPS · S3 API · evidencias| b2
  api -->|HTTPS · geocodificación| nominatim

  worker -->|1 · consulta outbox y registra resultados · TLS| pg
  worker -->|2 · publica tarea y espera confirmación · AMQPS| rabbit
  rabbit -->|3 · entrega mensaje pendiente · AMQPS| worker
  worker -->|4 · lee evidencias y guarda acta PDF · HTTPS/S3 API| b2
  worker -->|5 · ACK tras procesar o persistir reintento| rabbit
  worker -->|NACK/reencola si no puede guardar reintento| rabbit
  worker -->|Actualiza o invalida caché · TLS| redis

  admin -->|HTTPS · teselas| osm
  admin -->|HTTPS · rutas| osrm
  admin -.->|Solo si se configura| maptiler
  worker -.->|Solo con AWS_SEND_REAL_EMAIL=true| resend

  github --> actions
  actions -.->|Compila y publica consola| pages
  actions -.->|Construye y publica imágenes| ecr
  actions -.->|Lee y actualiza terraform.tfstate| tfstate
  ecr -.->|Imagen backend para API y worker| api
  ecr -.->|Imagen portal| portal
  actions -.->|Terraform inicia migraciones al actualizar versión| migrations
  migrations -->|Aplica cambios de esquema · TLS| pg
  secrets -.->|Inyecta configuración| api
  secrets -.->|Inyecta configuración| worker
  secrets -.->|DATABASE_URL y ADMIN_PASSWORD| migrations
  api -.-> logs
  portal -.-> logs
  worker -.-> logs

  style personas fill:#fff7e6,stroke:#b7791f,stroke-width:2px,color:#432f12;
  style dnsedge fill:#e8f3ff,stroke:#2878b8,stroke-width:2px,color:#102a43;
  style frontend fill:#eaf6ff,stroke:#2878b8,stroke-width:2px,color:#102a43;
  style backend fill:#fff3e3,stroke:#c46a13,stroke-width:2px,color:#432707;
  style data fill:#eaf7ed,stroke:#36834a,stroke-width:2px,color:#17351e;
  style geo fill:#f2edff,stroke:#7653b5,stroke-width:2px,color:#28184a;
  style ops fill:#edf1f5,stroke:#52677d,stroke-width:2px,color:#1f2933;
  classDef frontendStyle fill:#d9edff,stroke:#1769aa,stroke-width:2px,color:#102a43;
  classDef backendStyle fill:#ffe5c2,stroke:#b85c00,stroke-width:2px,color:#432707;
  classDef dataStyle fill:#d9f0df,stroke:#28733d,stroke-width:2px,color:#17351e;
  classDef externalStyle fill:#eadfff,stroke:#6543a1,stroke-width:2px,color:#28184a;
  classDef opsStyle fill:#e3e9ef,stroke:#46596b,stroke-width:2px,color:#1f2933;
  class pages,portal frontendStyle;
  class alb,acm,vpc,api,worker backendStyle;
  class pg,replica,redis,rabbit,b2 dataStyle;
  class domain,dns,osm,nominatim,osrm,maptiler,resend externalStyle;
  class github,actions,ecr,tfstate,secrets,logs opsStyle;
  linkStyle default stroke:#243b53,stroke-width:2px;
```

## Componentes, proveedores y función

| Categoría | Tecnología | Proveedor | Función en el sistema |
|---|---|---|---|
| Frontend institucional | React 19, TypeScript, Vite 6 | Cloudflare Pages | Sirve la consola de operaciones; desde el navegador llama a la API por HTTPS. |
| Frontend ciudadano | Next.js 15, React 19, Node.js 22 | AWS ECS Fargate | Sirve el portal público y el portal del administrado. Consume la API REST. |
| Backend API | Node.js 22, TypeScript, NestJS 10, Express | AWS ECS Fargate | Expone los módulos y endpoints REST para consola y portales. |
| API y contrato | Swagger UI, OpenAPI 3 | NestJS en AWS ECS Fargate | Publica la documentación interactiva de la API en `/docs`. |
| Validación de solicitudes | Zod | API NestJS | Valida y transforma entradas HTTP antes de ejecutar casos de uso. |
| Autenticación y permisos | JWT, RBAC, `@nestjs/jwt`, `bcryptjs` | API NestJS | Emite y valida tokens, controla roles y verifica contraseñas. |
| Seguridad HTTP | Helmet, CORS | API NestJS | Aplica encabezados de seguridad y restringe orígenes web permitidos. |
| Worker de tareas | Node.js 22, TypeScript, `amqplib` | AWS ECS Fargate | Consulta el outbox, publica/consume trabajos, genera actas y guarda resultados. Usa la imagen `backend` de ECR con el comando `dist/worker.js`. |
| Migraciones de base de datos | Node.js, `migrar.cjs` | Tarea puntual de ECS Fargate | Aplica cambios de esquema a PostgreSQL durante el despliegue; recibe `DATABASE_URL` y `ADMIN_PASSWORD` desde Secrets Manager. |
| Documentos y reportes | PDFKit, ExcelJS | Librerías del backend en Node.js | Genera actas PDF y exportaciones Excel. |
| Códigos QR | `qrcode` | Consola React | Genera códigos QR asociados a las fichas públicas. |
| Base de datos primaria | PostgreSQL con TLS | Neon | Conserva cuentas, expedientes, auditoría, outbox y resultados del worker. |
| Réplica de lectura | PostgreSQL con TLS | Neon | Atiende lecturas y reportes configurados para la réplica. |
| Caché | Redis con TLS | Upstash | Acelera el directorio público y las consultas QR; API y worker acceden por TLS. |
| Cola de tareas | RabbitMQ durable con AMQPS | CloudAMQP | Mantiene trabajos hasta su entrega y confirmación del worker; permite reencolar mensajes fallidos. |
| Archivos y actas | API compatible con S3 | Backblaze B2 | Guarda evidencias originales y actas PDF en un bucket privado. |
| DNS | CNAME para `api.*`, `portal.*` y `consola.*` | Cloudflare DNS, zona `auraperu.shop` | Resuelve API y portal al ALB, y consola a Cloudflare Pages. |
| Registro del dominio | Dominio `auraperu.shop` | Spaceship | Registra el dominio público y administra su renovación. |
| CDN | CDN integrado con Pages | Cloudflare | Distribuye los archivos estáticos de la consola institucional. |
| Entrada y balanceo | Application Load Balancer, reglas por host | AWS | Recibe HTTPS y envía `api.*` a la API y `portal.*` al portal. |
| TLS | Certificado TLS y listener HTTPS | AWS Certificate Manager (ACM) + ALB | Termina TLS en el balanceador para los dominios de API y portal. |
| Red | VPC, dos subredes, Internet Gateway, tablas de rutas y Security Groups | AWS | Conecta las tareas y controla el tráfico desde el ALB y hacia servicios externos. |
| Cómputo y contenedores | ECS Fargate, Docker | AWS (us-east-2 / Ohio por defecto) | Ejecuta API, portal, worker y migraciones sin administrar servidores EC2. |
| Registro de imágenes | Amazon ECR | AWS | Guarda imágenes de backend y portal etiquetadas por SHA de Git. El worker reutiliza la imagen backend. |
| Secretos | AWS Secrets Manager | AWS | Entrega credenciales y URLs de Neon, Upstash, CloudAMQP, B2 y JWT a las tareas autorizadas. |
| Logs | CloudWatch Logs | AWS | Recibe logs de API, portal, worker y migraciones. |
| Infraestructura como código | Terraform 1.12, proveedor AWS 6.x | HashiCorp y AWS | Define VPC, ALB, ECS, ECR, IAM, secretos referenciados y logging. |
| Estado de Terraform | `terraform.tfstate` en bucket privado | Amazon S3, us-east-2 | Conserva el estado compartido de recursos AWS para que los despliegues de Terraform puedan calcular cambios. Es distinto del almacenamiento de evidencias de la aplicación en Backblaze B2. |
| CI/CD | GitHub Actions, OIDC, Wrangler | GitHub, AWS y Cloudflare | En push a `sprint03-completo`, construye/publica la consola y ejecuta el workflow de despliegue AWS. OIDC entrega credenciales temporales a AWS. |
| Geografía: teselas | OpenStreetMap | OpenStreetMap Foundation / comunidad | Proporciona la cartografía que visualiza la consola. El workflow usa sus teselas por defecto. |
| Geografía: geocodificación | Nominatim | Servicio de OpenStreetMap | Convierte direcciones escritas en coordenadas desde la API. |
| Geografía: rutas | OSRM | Servidor público `router.project-osrm.org` | Calcula rutas solicitadas desde el mapa en el navegador. |
| Pruebas de backend | Jest, ts-jest | Herramientas del repositorio/GitHub Actions | Ejecuta pruebas unitarias y de integración. |
| Pruebas de frontend | Testing Library, jsdom | Herramientas del repositorio/GitHub Actions | Comprueba componentes y flujos de interfaz. |
| Pruebas remotas y carga | Playwright, k6 | GitHub Actions | Ejecuta flujos de navegador y pruebas de carga del entorno de evaluación. |
| Compilación observada en la cuenta | Proyecto AWS CodeBuild conectado a GitHub | AWS | La captura muestra un proyecto de build configurado. El workflow de despliegue versionado en este repositorio usa GitHub Actions; la captura de CodeBuild por sí sola no demuestra que se ejecute automáticamente en cada push. |

## Servicios alternativos u opcionales

| Componente | Estado en la configuración | Función |
|---|---|---|
| MapTiler | Alternativa configurable; OpenStreetMap queda como valor predeterminado. | Puede sustituir las teselas si se configura `VITE_GIS_TILE_URL` y, si corresponde, `VITE_GIS_API_KEY`. |
| Resend | Opcional; el envío de correo real está desactivado por defecto (`AWS_SEND_REAL_EMAIL=false`). | Envía correo real cuando se habilita y se configuran la clave y el remitente. |
| EC2 | El panel de Ohio muestra cero instancias EC2. | El sistema ejecuta los contenedores en ECS Fargate, sin administrar instancias EC2. |

## Comunicación de RabbitMQ

1. La API escribe la inspección, auditoría y tarea pendiente del outbox en PostgreSQL dentro de una transacción.
2. El worker consulta el outbox y publica el ID de tarea en RabbitMQ mediante AMQPS, esperando la confirmación de publicación.
3. RabbitMQ entrega el mensaje al worker consumidor.
4. El worker procesa el acta, lee evidencias de B2, guarda el PDF y registra el resultado en PostgreSQL.
5. El worker confirma el mensaje con ACK al completar el trabajo o guardar un reintento. Si no puede guardar el reintento, envía NACK y RabbitMQ vuelve a encolar el mensaje.

## Evidencias visuales de componentes y proveedores

Las capturas siguientes proceden de `sprint 03.docx`. Cada una identifica el componente mostrado, qué función cumple y por qué forma parte del sistema o de su operación. La captura de Neon se omite según lo solicitado.

### Cloudflare Pages y DNS

#### 1. Proyecto de Cloudflare Pages

![Proyecto SIFITUR en Cloudflare Pages](./imagenes-sprint03/01-cloudflare-pages-proyecto.png)

- **Componente:** Cloudflare Pages, proyecto `sifitur-consola`.
- **Función:** aloja y distribuye los archivos estáticos de la consola React/Vite.
- **Por qué:** entrega la interfaz institucional desde una CDN. La consola se publica desde GitHub Actions; la captura indica que el proyecto no tiene conexión Git nativa.

#### 2. Despliegues de la consola

![Historial de despliegues de Cloudflare Pages](./imagenes-sprint03/02-cloudflare-pages-despliegues.png)

- **Componente:** historial de deployments de Cloudflare Pages.
- **Función:** relaciona despliegues con la rama `sprint03-completo`, sus URLs y su estado en la fecha de la captura.
- **Por qué:** permite revisar qué versión de la consola quedó publicada y abrirla para validar el frontend.

#### 3. Zona DNS de `auraperu.shop`

![Registros DNS en Cloudflare](./imagenes-sprint03/03-cloudflare-dns-zona.png)

- **Componente:** Cloudflare DNS.
- **Función:** resuelve registros de API y portal hacia el ALB de AWS y la consola hacia Pages.
- **Por qué:** conecta los nombres públicos con los servicios alojados y habilita el uso de dominios propios.

### AWS

#### 4. Panel de recursos EC2 en Ohio

![Panel AWS EC2 en la región Ohio](./imagenes-sprint03/04-aws-panel-ec2-y-recursos.png)

- **Componente:** panel de recursos de la región `us-east-2`.
- **Función:** muestra recursos de la cuenta, incluidos cero instancias EC2 y un balanceador.
- **Por qué:** documenta que el cómputo de la aplicación usa ECS Fargate y no servidores EC2 administrados por el equipo.

#### 5. Bucket de estado Terraform en Amazon S3

![Bucket S3 para el estado de Terraform](./imagenes-sprint03/05-aws-s3-bucket-estado-terraform.png)

- **Componente:** Amazon S3, bucket de estado de Terraform.
- **Función:** almacena el estado remoto de la infraestructura AWS.
- **Por qué:** permite que las ejecuciones de Terraform compartan el inventario actualizado de recursos. Este bucket no guarda las evidencias de usuarios, que se almacenan en Backblaze B2.

#### 6. Objeto `terraform.tfstate`

![Objeto terraform.tfstate en S3](./imagenes-sprint03/06-aws-s3-objeto-terraform-state.png)

- **Componente:** objeto `terraform.tfstate` en la ruta del stack híbrido.
- **Función:** registra los recursos que Terraform asocia con el despliegue.
- **Por qué:** permite comparar la configuración declarada con los recursos ya creados al preparar cambios de infraestructura.

#### 7. Propiedades del estado remoto

![Propiedades del objeto de estado Terraform](./imagenes-sprint03/07-aws-s3-propiedades-estado-terraform.png)

- **Componente:** metadatos del objeto de estado en S3.
- **Función:** identifica ubicación, clave, región, tamaño y versión del objeto.
- **Por qué:** ayuda a confirmar que el backend remoto apunta al archivo correcto; el bucket debe permanecer privado porque el estado puede contener datos de infraestructura sensibles.

#### 8. Proyectos AWS CodeBuild

![Proyectos de compilación CodeBuild](./imagenes-sprint03/08-aws-codebuild-proyectos.png)

- **Componente:** AWS CodeBuild.
- **Función:** ofrece entornos administrados para ejecutar compilaciones; la captura muestra un proyecto enlazado al repositorio y proyectos configurados en la cuenta.
- **Por qué:** puede compilar artefactos dentro de AWS. El flujo de despliegue definido en el repositorio usa GitHub Actions; esta captura no demuestra que CodeBuild se dispare en cada push.

#### 9. Configuración e historial de CodeBuild

![Configuración e historial de compilación AWS CodeBuild](./imagenes-sprint03/09-aws-codebuild-configuracion-build.png)

- **Componente:** configuración e historial del proyecto `sifitur-hibrido-deploy`.
- **Función:** muestra el repositorio de origen, el rol de servicio y el historial de compilación de la rama.
- **Por qué:** permite auditar cómo se ejecutó una compilación en AWS y revisar su resultado.

#### 10. Certificado TLS de AWS Certificate Manager

![Certificado de ACM emitido y en uso](./imagenes-sprint03/10-aws-acm-certificado-tls.png)

- **Componente:** AWS Certificate Manager (ACM).
- **Función:** proporciona el certificado TLS asociado al dominio de evaluación y sus subdominios de API y portal.
- **Por qué:** cifra las conexiones HTTPS y permite que el ALB presente un certificado válido a los navegadores.

#### 11. Servicios del clúster ECS

![Clúster ECS SIFITUR con API, portal y worker](./imagenes-sprint03/11-aws-ecs-servicios-activos.png)

- **Componente:** Amazon ECS con AWS Fargate.
- **Función:** ejecuta los servicios `api`, `portal` y `worker` como tareas de contenedores.
- **Por qué:** separa el frontend público, la API y el procesamiento de tareas; pueden actualizarse y escalarse como servicios distintos.

### CloudAMQP y dominio

#### 12. Instancia de CloudAMQP

![Instancia RabbitMQ en CloudAMQP](./imagenes-sprint03/12-cloudamqp-instancia.png)

- **Componente:** instancia `sifitur-rabbitmq` de CloudAMQP, plan Little Lemur, región Ohio.
- **Función:** hospeda el broker RabbitMQ que recibe tareas y las entrega al worker.
- **Por qué:** desacopla las solicitudes de la API de la generación de actas y otros trabajos que se completan en segundo plano.

#### 13. Detalles de conexión RabbitMQ

![Detalles de la instancia CloudAMQP](./imagenes-sprint03/13-cloudamqp-detalles-rabbitmq.png)

- **Componente:** configuración del broker y conexión AMQP/TLS.
- **Función:** identifica la región, host, puertos y credenciales de la instancia; la contraseña aparece oculta.
- **Por qué:** permite configurar API y worker para comunicarse con el broker mediante una conexión protegida.

#### 14. Dominio en Spaceship

![Dominio auraperu.shop en Spaceship](./imagenes-sprint03/14-spaceship-dominio.png)

- **Componente:** Spaceship, registrador del dominio `auraperu.shop`.
- **Función:** administra el registro, privacidad y renovación del dominio usado por los servicios.
- **Por qué:** ofrece una dirección estable para los usuarios. En la captura, la renovación automática aparece desactivada.

### CI/CD y servicios de datos

#### 15. Workflows de GitHub Actions

![Lista de workflows del repositorio en GitHub Actions](./imagenes-sprint03/15-github-actions-flujos.png)

- **Componente:** GitHub Actions.
- **Función:** organiza los flujos de CI, publicación en Cloudflare y despliegue en AWS.
- **Por qué:** automatiza pasos repetibles y mantiene sus ejecuciones asociadas a commits y a la rama del proyecto.

#### 16. Caché Upstash Redis

![Panel de la base Redis de Upstash](./imagenes-sprint03/16-upstash-redis.png)

- **Componente:** Upstash Redis con TLS.
- **Función:** conserva respuestas de lectura frecuentes, como consultas del directorio y códigos QR.
- **Por qué:** reduce lecturas repetidas a PostgreSQL y mejora el tiempo de respuesta. El token aparece oculto en la captura.

#### 18. Almacenamiento Backblaze B2

![Bucket privado de Backblaze B2](./imagenes-sprint03/18-backblaze-b2-bucket.png)

- **Componente:** bucket privado de Backblaze B2.
- **Función:** guarda archivos de evidencia y documentos generados por el sistema mediante una API compatible con S3.
- **Por qué:** separa objetos del almacenamiento relacional y mantiene cifrado y versiones de los archivos.

### Cartografía opcional

#### 19. Catálogo de teselas MapTiler

![Catálogo de teselas de MapTiler](./imagenes-sprint03/19-maptiler-catalogo-tiles.png)

- **Componente:** MapTiler Cloud.
- **Función:** ofrece estilos de teselas de mapa para aplicaciones geográficas.
- **Por qué:** puede servir como proveedor alternativo si se configura en la consola. El sistema usa OpenStreetMap por defecto; la captura del catálogo no demuestra que MapTiler esté conectado a la aplicación.
