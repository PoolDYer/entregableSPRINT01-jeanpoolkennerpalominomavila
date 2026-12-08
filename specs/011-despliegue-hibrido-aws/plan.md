# Plan de implementación — Despliegue híbrido de SIFITUR

**Fecha** 2026-12-07 · **Especificación** [spec.md](spec.md)

## Resumen

Agregar un perfil de evaluación híbrido. Reutilizar la aplicación y el contrato de datos del sprint anterior.

## Contexto técnico

- **Lenguaje y versiones** Node.js 22, TypeScript, React/Vite, Next.js y Terraform.
- **Dependencias** Cloudflare Pages, ECS Fargate, ALB, ACM, ECR, Secrets Manager, CloudWatch, Neon, Upstash, CloudAMQP, Backblaze B2, Resend, OpenStreetMap y OSRM.
- **Persistencia e integraciones** Usar las migraciones existentes, conexiones TLS, un endpoint de lectura y el trabajador independiente.
- **Pruebas y despliegue** GitHub Actions con OIDC y pruebas acotadas sobre el entorno de evaluación.
- **Restricciones y objetivos** Una instancia inicial y dos como máximo para ambos servicios HTTP. Un trabajador inicial y un balanceador compartido. Respetar cuotas y datos ficticios.

## Comprobación constitucional

| Principio | Evidencia o acción pendiente |
|---|---|
| I · Especificar primero | Spec, checklist, plan y tareas por tecnología antes del cambio. |
| II · Monolito modular | Adaptar configuraciones existentes sin mover reglas de dominio. |
| III · Privacidad | TLS, pruebas sintéticas y secretos fuera de Git. |
| IV · Continuidad | Mantener migraciones, revisión de lectura, outbox y degradación de caché. |
| V · Evidencia | Vincular pruebas y métricas observadas con el entorno y SHA. |

## Estructura del proyecto

### Documentos de la funcionalidad

[Investigación](research.md), [modelo](data-model.md), [contrato](contracts/configuracion.md), [guía](quickstart.md), [checklist](checklists/requirements.md) y [tareas](tasks.md).

### Código fuente

El perfil Terraform vive en `infra/aws-hybrid/`. Los nuevos workflows y los adaptadores se integran por ramas individuales con ámbitos de archivos separados.

## Fases

1. Acordar requisitos, variables y responsables.
2. Implementar cada tecnología desde su conversación.
3. Integrar y comprobar estáticamente. Registrar por separado las verificaciones externas.

## Excepciones y complejidad

La evidencia cloud que pide el usuario amplía la regla de laboratorio local de la constitución solo para el entorno de evaluación propio. Usar datos ficticios, carga acotada y activación explícita. El perfil completo ya existente conserva la topología de alta disponibilidad.
