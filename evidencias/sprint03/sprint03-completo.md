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
    dns["DNS del dominio<br/>CNAME para api.* y portal.*<br/>Proveedor DNS no especificado"]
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
  class dns,osm,nominatim,osrm,maptiler,resend externalStyle;
  class github,actions,ecr,secrets,logs opsStyle;
  linkStyle default stroke:#243b53,stroke-width:2px,color:#152536;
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
| DNS | Registros CNAME `api.*` y `portal.*` | Proveedor DNS no indicado en el repositorio | Dirige esos hosts al nombre DNS del ALB. El hostname de la consola se configura aparte para Cloudflare Pages. |
| CDN | CDN integrado con Pages | Cloudflare | Distribuye los archivos estáticos de la consola institucional. |
| Entrada y balanceo | Application Load Balancer, reglas por host | AWS | Recibe HTTPS y envía `api.*` a la API y `portal.*` al portal. |
| TLS | Certificado TLS y listener HTTPS | AWS Certificate Manager (ACM) + ALB | Termina TLS en el balanceador para los dominios de API y portal. |
| Red | VPC, dos subredes, Internet Gateway, tablas de rutas y Security Groups | AWS | Conecta las tareas y controla el tráfico desde el ALB y hacia servicios externos. |
| Cómputo y contenedores | ECS Fargate, Docker | AWS (us-east-2 / Ohio por defecto) | Ejecuta API, portal, worker y migraciones sin administrar servidores EC2. |
| Registro de imágenes | Amazon ECR | AWS | Guarda imágenes de backend y portal etiquetadas por SHA de Git. El worker reutiliza la imagen backend. |
| Secretos | AWS Secrets Manager | AWS | Entrega credenciales y URLs de Neon, Upstash, CloudAMQP, B2 y JWT a las tareas autorizadas. |
| Logs | CloudWatch Logs | AWS | Recibe logs de API, portal, worker y migraciones. |
| Infraestructura como código | Terraform 1.12, proveedor AWS 6.x | HashiCorp y AWS | Define VPC, ALB, ECS, ECR, IAM, secretos referenciados y logging. |
| CI/CD | GitHub Actions, OIDC, Wrangler | GitHub, AWS y Cloudflare | En push a `sprint03-completo`, construye/publica la consola y ejecuta el workflow de despliegue AWS. OIDC entrega credenciales temporales a AWS. |
| Geografía: teselas | OpenStreetMap | OpenStreetMap Foundation / comunidad | Proporciona la cartografía que visualiza la consola. El workflow usa sus teselas por defecto. |
| Geografía: geocodificación | Nominatim | Servicio de OpenStreetMap | Convierte direcciones escritas en coordenadas desde la API. |
| Geografía: rutas | OSRM | Servidor público `router.project-osrm.org` | Calcula rutas solicitadas desde el mapa en el navegador. |
| Pruebas de backend | Jest, ts-jest | Herramientas del repositorio/GitHub Actions | Ejecuta pruebas unitarias y de integración. |
| Pruebas de frontend | Testing Library, jsdom | Herramientas del repositorio/GitHub Actions | Comprueba componentes y flujos de interfaz. |
| Pruebas remotas y carga | Playwright, k6 | GitHub Actions | Ejecuta flujos de navegador y pruebas de carga del entorno de evaluación. |

## Servicios alternativos u opcionales

| Componente | Estado en la configuración | Función |
|---|---|---|
| MapTiler | Alternativa configurable; OpenStreetMap queda como valor predeterminado. | Puede sustituir las teselas si se configura `VITE_GIS_TILE_URL` y, si corresponde, `VITE_GIS_API_KEY`. |
| Resend | Opcional; el envío de correo real está desactivado por defecto (`AWS_SEND_REAL_EMAIL=false`). | Envía correo real cuando se habilita y se configuran la clave y el remitente. |
| DNS administrado por Route 53 | No aparece como recurso creado por Terraform. | El dominio y sus registros DNS deben configurarse en el proveedor elegido; el repositorio solicita CNAME al ALB. |

## Comunicación de RabbitMQ

1. La API escribe la inspección, auditoría y tarea pendiente del outbox en PostgreSQL dentro de una transacción.
2. El worker consulta el outbox y publica el ID de tarea en RabbitMQ mediante AMQPS, esperando la confirmación de publicación.
3. RabbitMQ entrega el mensaje al worker consumidor.
4. El worker procesa el acta, lee evidencias de B2, guarda el PDF y registra el resultado en PostgreSQL.
5. El worker confirma el mensaje con ACK al completar el trabajo o guardar un reintento. Si no puede guardar el reintento, envía NACK y RabbitMQ vuelve a encolar el mensaje.

## Estado del despliegue en GitHub Actions

Al 8 de diciembre de 2026, la última ejecución visible de **Consola SIFITUR en Cloudflare Pages** terminó correctamente: [workflow de Cloudflare Pages](https://github.com/PoolDYer/entregableSPRINT01-jeanpoolkennerpalominomavila/actions/workflows/cloudflare-pages.yml). La última ejecución visible de **Despliegue híbrido de SIFITUR** en AWS aparece fallida: [workflow de AWS híbrido](https://github.com/PoolDYer/entregableSPRINT01-jeanpoolkennerpalominomavila/actions/workflows/aws-hibrido.yml). Esta ficha describe los componentes definidos para el perfil híbrido; no afirma que todos estén actualmente provisionados y disponibles.
