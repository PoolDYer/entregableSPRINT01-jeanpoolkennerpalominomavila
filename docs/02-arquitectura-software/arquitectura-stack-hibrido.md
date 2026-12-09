# Arquitectura del stack híbrido de SIFITUR

Diagrama de ejecución y despliegue. Los tres límites principales agrupan el sistema por capa; cada componente indica también su proveedor de alojamiento. Las líneas continuas representan tráfico de ejecución y las discontinuas, despliegue o configuración.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"background": "#f4f7fb", "primaryTextColor": "#152536", "lineColor": "#243b53", "edgeLabelBackground": "#ffffff", "clusterBkg": "#e9eff6", "clusterBorder": "#52677d", "fontSize": "20px", "fontFamily": "Arial"}, "flowchart": {"curve": "linear", "nodeSpacing": 48, "rankSpacing": 68}}}%%
flowchart LR
  subgraph personas["Usuarios"]
    admin["Personal institucional<br/>Navegador"]
    ciudadano["Ciudadanos y prestadores<br/>Navegador"]
  end

  subgraph frontend["BOUNDARY 1 · FRONTEND"]
    pages["Cloudflare Pages + CDN<br/>Consola institucional<br/>React 19 · TypeScript · Vite 6"]
    portal["AWS ECS Fargate<br/>Portal público y del administrado<br/>Next.js 15 · React 19 · Node.js"]
  end

  subgraph backend["BOUNDARY 2 · BACKEND"]
    alb["AWS ALB + ACM<br/>Enrutamiento por host · HTTPS/TLS"]
    api["AWS ECS Fargate<br/>API REST y Swagger<br/>Node.js · TypeScript · NestJS 10<br/>JWT · RBAC"]
    worker["AWS ECS Fargate<br/>Worker Node.js · TypeScript<br/>Procesamiento de tareas y generación PDF"]
  end

  subgraph almacenamiento["BOUNDARY 3 · DATOS Y ALMACENAMIENTO"]
    subgraph persistencia["Persistencia, caché, mensajería y archivos"]
      pg["Neon PostgreSQL<br/>Base primaria: expedientes, auditoría,<br/>outbox y resultados · TLS"]
      replica["Neon PostgreSQL<br/>Réplica de lectura · TLS"]
      redis["Upstash Redis<br/>Caché · TLS"]
      rabbit["CloudAMQP RabbitMQ<br/>Cola durable · AMQPS"]
      b2["Backblaze B2<br/>Bucket privado · API compatible con S3"]
    end
    subgraph geografia["Servicios geográficos externos"]
      osm["OpenStreetMap<br/>Teselas del mapa"]
      nominatim["Nominatim de OpenStreetMap<br/>Geocodificación"]
      osrm["OSRM<br/>Cálculo de rutas"]
      maptiler["MapTiler<br/>Alternativa de teselas<br/>solo si se configura"]
    end
  end

  subgraph operaciones["BOUNDARY · ENTREGA Y OPERACIÓN"]
    github["GitHub<br/>rama sprint03-completo"]
    actions["GitHub Actions<br/>OIDC · Terraform · Docker"]
    ecr["AWS ECR<br/>Imágenes Docker por SHA"]
    secrets["AWS Secrets Manager<br/>Credenciales y URLs privadas"]
    logs["AWS CloudWatch<br/>Logs de API y worker"]
  end

  admin -->|HTTPS: descarga la consola| pages
  pages -->|El navegador llama a la API por HTTPS| alb
  ciudadano -->|HTTPS: abre el portal| alb
  alb -->|Host api.* · HTTPS/TLS| api
  alb -->|Host portal.* · HTTPS/TLS| portal
  portal -->|HTTPS · API REST| api

  api -->|1 · Transacción: inspección + auditoría + tarea outbox · TLS| pg
  api -->|SQL de lectura/reportes · TLS| replica
  api -->|Redis/RESP sobre TLS · caché| redis
  api -->|HTTPS · S3 API · evidencias| b2
  api -->|HTTPS · búsqueda de direcciones| nominatim

  worker -->|2 · Consulta periódica de tareas outbox · TLS| pg
  worker -->|3 · Publica mensaje y espera confirmación · AMQPS| rabbit
  rabbit -->|4 · Entrega tarea pendiente · AMQPS| worker
  worker -->|5 · Lee evidencias y guarda acta PDF · HTTPS/S3 API| b2
  worker -->|6 · Guarda resultado/reintento en PostgreSQL · TLS| pg
  worker -->|7 · ACK al completar o guardar reintento · AMQPS| rabbit
  worker -->|NACK y reencola si falla el guardado del reintento · AMQPS| rabbit
  worker -->|Actualiza o invalida caché · Redis/RESP sobre TLS| redis

  admin -->|HTTPS · teselas por demanda| osm
  admin -->|HTTPS · rutas| osrm
  admin -.->|Alternativa configurable| maptiler

  github --> actions
  actions -.->|Build y publicación de la consola| pages
  actions -.->|Build y push de imágenes| ecr
  ecr -.->|Imágenes etiquetadas por SHA| api
  ecr -.->|Imágenes etiquetadas por SHA| portal
  ecr -.->|Imágenes etiquetadas por SHA| worker
  actions -.->|Terraform actualiza ECS y ALB| alb
  secrets -.->|Inyecta configuración sensible| api
  secrets -.->|Inyecta configuración sensible| worker
  api -.->|stdout/stderr| logs
  worker -.->|stdout/stderr| logs

  style personas fill:#fff7e6,stroke:#b7791f,stroke-width:2px,color:#432f12;
  style frontend fill:#e8f3ff,stroke:#2878b8,stroke-width:2px,color:#102a43;
  style backend fill:#fff3e3,stroke:#c46a13,stroke-width:2px,color:#432707;
  style almacenamiento fill:#edf7ef,stroke:#36834a,stroke-width:2px,color:#17351e;
  style persistencia fill:#e1f2e5,stroke:#36834a,stroke-width:2px,color:#17351e;
  style geografia fill:#f2edff,stroke:#7653b5,stroke-width:2px,color:#28184a;
  style operaciones fill:#edf1f5,stroke:#52677d,stroke-width:2px,color:#1f2933;
  classDef frontendStyle fill:#d9edff,stroke:#1769aa,stroke-width:2px,color:#102a43;
  classDef backendStyle fill:#ffe5c2,stroke:#b85c00,stroke-width:2px,color:#432707;
  classDef dataStyle fill:#d9f0df,stroke:#28733d,stroke-width:2px,color:#17351e;
  classDef opsStyle fill:#e3e9ef,stroke:#46596b,stroke-width:2px,color:#1f2933;
  class pages,portal frontendStyle;
  class alb,api,worker backendStyle;
  class pg,replica,redis,rabbit,b2,osm,nominatim,osrm,maptiler dataStyle;
  class github,actions,ecr,secrets,logs opsStyle;
  linkStyle default stroke:#243b53,stroke-width:2px,color:#152536;
```

## Cómo leer los límites

- **Frontend:** contiene la consola institucional y el portal ciudadano, aunque se alojan en proveedores distintos: Cloudflare Pages y AWS ECS Fargate.
- **Backend:** contiene el balanceador de entrada de AWS, la API NestJS y el worker Node.js en ECS Fargate.
- **Datos y almacenamiento:** contiene PostgreSQL, Redis, RabbitMQ, el almacenamiento de objetos y los servicios geográficos consumidos por el sistema.
- **Entrega y operación:** muestra los recursos que publican y configuran los componentes; no es una cuarta capa funcional.

## Flujos principales

1. El navegador descarga la consola de Cloudflare Pages; el código de la consola llama a la API por HTTPS. El portal se sirve desde AWS y también llama a la API.
2. El ALB usa el nombre del host para dirigir solicitudes a la API o al portal, ambos detrás de HTTPS/TLS.
3. La API escribe en PostgreSQL primaria, lee reportes desde la réplica, usa Redis como caché, almacena evidencias en B2 y consulta Nominatim para geocodificar direcciones.
4. **Ciclo de RabbitMQ:** la API confirma inspección, auditoría y tarea outbox en una transacción PostgreSQL. El worker consulta el outbox, publica la tarea en RabbitMQ y espera confirmación; luego consume el mensaje, genera el acta, guarda el PDF en B2 y registra el resultado. Confirma (ACK) cuando termina o cuando deja persistido el reintento; si no puede persistirlo, rechaza y reencola (NACK).
5. El navegador solicita teselas a OpenStreetMap y rutas a OSRM. MapTiler es una alternativa configurable; el workflow usa OpenStreetMap por defecto.
6. GitHub Actions publica la consola en Cloudflare Pages y las imágenes en ECR; Terraform actualiza ECS y el ALB. Secrets Manager entrega configuración privada y CloudWatch recibe los logs.

El diagrama representa el perfil híbrido configurado en el repositorio. La disponibilidad real depende de que las cuentas, variables, secretos, dominios y servicios estén configurados.
