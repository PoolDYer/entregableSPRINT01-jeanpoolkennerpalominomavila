# Contrato de integración por tecnología

## Convenciones

- Base compartida Git `codex/011-despliegue-hibrido-aws`. Cada conversación trabaja en un checkout aislado y entrega commits locales en su propia rama.
- Raíz Terraform `infra/aws-hybrid/`. AWS por defecto en Ohio (`us-east-2`). Reutilizar targets `backend` y `portal` de `deploy/aws/Dockerfile`.
- `var.name` es el prefijo, `var.region` la región, `var.domain` un dominio base `evaluacion.*`, `var.console_url` la URL HTTPS real de Pages, `var.image_tag` el SHA o null antes de publicar imágenes, `var.external_secret_arn` y `var.certificate_arn` los ARN regionales.
- `contexto.tf` define `local.api_url`, `local.portal_url`, `local.web_url`, `local.app_ports` (`{api=3400,portal=3200}`), `local.app_hosts` y outputs `api_url`, `portal_url`, `web_url`.

| Tecnología | Archivos o área | Contrato |
|---|---|---|
| AWS ALB | `infra/aws-hybrid/red-alb.tf` | `aws_lb.app`, `aws_lb_target_group.app` y `aws_lb_listener_rule.app` por api/portal, `aws_subnet.app`, y `aws_security_group.tasks`. TLS desde `local.tls_certificate_arn`. Exponer hostname DNS del ALB como `alb_dns_name`. |
| AWS ACM | `infra/aws-hybrid/acm.tf`, `deploy/aws-hybrid/acm/` | `local.tls_certificate_arn` a partir de `var.certificate_arn`. Validación DNS del certificado regional, con instrucciones para los dos subdominios. |
| AWS ECR | `infra/aws-hybrid/ecr.tf` | `aws_ecr_repository.app` por backend/portal y etiquetas SHA inmutables. Repositorios `<name>/<clave>`. |
| AWS ECS Fargate | `infra/aws-hybrid/ecs.tf`, `infra/aws-hybrid/migrar-ecs.sh` | API y portal 1–2 tareas, worker 1. Migración previa a servicios. Omitir tareas/servicios ECS con `image_tag=null`. Una IP pública de salida por tarea con ingreso limitado por grupo. |
| AWS Secrets Manager | `infra/aws-hybrid/secrets.tf` | `aws_iam_role.execution` y `local.task_secrets` con mapas de nombre a ARN por api/portal/worker/migrations. Inyección por referencia. |
| AWS CloudWatch | `infra/aws-hybrid/cloudwatch.tf` | `aws_cloudwatch_log_group.app` por api/portal/worker/migrations, retención acotada y métricas de evaluación. |
| Cloudflare Pages | `deploy/cloudflare-pages/` y `.github/workflows/cloudflare-pages.yml` | Publicar `web/dist`; usar `VITE_API_URL`, `VITE_PUBLIC_URL` y variables GIS. |
| Neon | `src/infra/replica.ts` y guía propia | `DATABASE_URL`, `DB_LECTURA_URL`. Mantener revisión y respaldo a primaria. |
| Upstash | Adaptador de caché y guía propia | `REDIS_URL` TLS y respaldo si falla. |
| CloudAMQP | `src/worker.ts` y guía propia | `AMQP_URL` TLS, cola durable, recuperación de trabajos y política compatible con broker compartido. |
| Backblaze B2 | Adaptador S3 y guía propia | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_AUTO_CREATE_BUCKET=false`. |
| Resend | Adaptador de correo y guía propia | `RESEND_API_KEY`, `EMAIL_FROM`. `SIFITUR_DEMO_SINK=true` por defecto. |
| OpenStreetMap | Guía de teselas propia | `VITE_GIS_TILE_URL`, `VITE_GIS_ATRIBUCION` en Pages. |
| OSRM | Guía de rutas propia y adaptador de rutas | `VITE_GIS_ROUTING_URL` en Pages. Mantener los flujos del mapa. |
| GitHub Actions | `.github/workflows/aws-hibrido.yml` y pruebas híbridas | Despliegue automático por push a `sprint03-completo`, con OIDC e imágenes etiquetadas por SHA; `workflow_dispatch` permite reintentar y las pruebas remotas siguen siendo explícitas. El perfil completo se ejecuta aparte. |

## Secreto del operador

- API: `DATABASE_URL`, `DB_LECTURA_URL`, `REDIS_URL`, `JWT_SECRET` y cinco campos S3 de conexión.
- Portal: solo variables públicas de URL.
- Worker: `DATABASE_URL`, `AMQP_URL`, `JWT_SECRET` y cinco campos S3. Si `var.send_real_email=true`, además `RESEND_API_KEY` y `EMAIL_FROM`.
- Migración: `DATABASE_URL` y `ADMIN_PASSWORD`.

Los valores de conexión quedan fuera de Git y del estado Terraform. Las
opciones de modo demo, puertos, URLs y creación de bucket son variables ordinarias.
