# Verificación del despliegue híbrido de SIFITUR

## Comprobaciones ejecutadas

| Comprobación | Resultado |
| --- | --- |
| `terraform -chdir=infra/aws-hybrid fmt -check` y `terraform validate` | Formato y esquema del módulo válidos |
| `actionlint` | Workflows de AWS, Pages y pruebas remotas válidos |
| `npm run build` y `npm run build:web` | API, consola React y portal Next.js compilados |
| `npm run test:cov -- --coverageReporters=text-summary` | 105 pruebas en 17 suites. Sentencias 97,65 %. Ramas 95,22 %. Funciones 97,15 %. Líneas 98,44 % |
| Análisis sintáctico del script de Playwright | Correcto |

Jest usa un `JWT_SECRET` temporal y los casos de proveedores externos usan
dobles de prueba. La disponibilidad de los proveedores se verifica en el entorno publicado.

## Trazabilidad de FR-001 por tecnología

| Incremento | Configuración comprobada en el repositorio | Evidencia pendiente en el entorno |
| --- | --- | --- |
| 012 ALB y red | Dos zonas, listener HTTPS, rutas por host y acceso a tareas desde el ALB | Salud de targets y resolución DNS |
| 013 ACM | ARN del certificado vinculado al listener y comprobación de región | Certificado emitido y coincidencia de hosts |
| 014 ECR | Repositorios backend y portal, etiquetas inmutables y escaneo al publicar | Dos imágenes visibles con el SHA desplegado |
| 015 ECS Fargate | Tarea de migración previa, worker separado y escalado de API y portal de una a dos tareas | Migración, estabilidad y escalado observados |
| 016 Secrets Manager e IAM | Claves por proceso, referencias ARN y flujo de GitHub con OIDC | Asunción de los roles y lectura de las referencias |
| 017 CloudWatch | Grupos de logs con retención de siete días | Logs de cuatro procesos y métricas de escalado |
| 018 Cloudflare Pages | Compilación React, despliegue con Wrangler y CORS con el origen de consola | Consola HTTPS y una solicitud autenticada desde Pages |
| 019 Neon | Prueba de solo lectura y requisito de revisión con retorno a primaria ante fallo | Consultas al escritor y al lector con métricas de Neon |
| 020 Upstash | Inyección de Redis TLS y pruebas de acierto y degradación | Fallo y acierto de caché por consulta en el entorno |
| 021 CloudAMQP | Prueba de AMQPS, cola durable, confirmación y reintentos | Acta consumida y recuperación del outbox |
| 022 Backblaze B2 | Bucket preexistente, cifrado, compatibilidad de sumas del SDK y prueba de reintento | Subida, descarga e integridad de evidencia y acta |
| 023 Resend | Envío simulado por defecto, opción de envío real y pruebas con doble de proveedor | Recepción de un correo si se habilita el envío |
| 024 OpenStreetMap | Teselas configurables y atribución | Mapa visible con atribución |
| 025 OSRM | URL de rutas configurable y comportamiento alternativo existente | Recorrido por calles y validación ante caída del proveedor |
| 026 GitHub Actions | Workflows con activación explícita, imágenes etiquetadas por SHA y artefactos de pruebas | Job de despliegue y artefactos de Playwright y k6 |

## Activación y cierre de la evaluación

La [guía de despliegue](../../docs/02-arquitectura-software/despliegue-hibrido-aws.md)
describe el contrato de dominio, certificado, roles, estado, secretos y
credenciales externas. Con el entorno publicado, registra DNS y HTTPS, el
flujo inspección → acta → QR, las métricas de Redis y Neon y los eventos de
escalado. Adjunta capturas de Playwright y el resumen k6 de ese despliegue.
