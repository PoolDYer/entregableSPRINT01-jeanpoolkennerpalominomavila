# Tareas — Despliegue híbrido de SIFITUR

## Fase 1 — Preparación

- [x] T001 Especificar el alcance y la evaluación en `specs/011-despliegue-hibrido-aws/spec.md`.
- [x] T002 Definir el contrato de configuración y la revisión constitucional en `specs/011-despliegue-hibrido-aws/contracts/configuracion.md` y `specs/011-despliegue-hibrido-aws/plan.md`.

## Fase 2 — Fundamentos

- [x] T003 Integrar los parámetros compartidos en `infra/aws-hybrid/contexto.tf` y preparar los checkouts separados.

## Fase 3 — US1 · Flujos en la nube

- [ ] T004 [P] [US1] Integrar AWS ALB y red según el contrato y el incremento `specs/012-aws-alb-red/`.
- [ ] T005 [P] [US1] Integrar AWS Certificate Manager según el contrato y el incremento `specs/013-aws-acm/`.
- [ ] T006 [P] [US1] Integrar Amazon ECR según el contrato y el incremento `specs/014-aws-ecr/`.
- [ ] T007 [P] [US1] Integrar AWS ECS Fargate según el contrato y el incremento `specs/015-aws-ecs-fargate/`.
- [ ] T008 [P] [US1] Integrar AWS Secrets Manager e IAM según el contrato y el incremento `specs/016-aws-secrets-manager/`.
- [ ] T009 [P] [US1] Integrar AWS CloudWatch según el contrato y el incremento `specs/017-aws-cloudwatch/`.
- [ ] T010 [P] [US1] Integrar Cloudflare Pages según el contrato y el incremento `specs/018-cloudflare-pages/`.
- [ ] T011 [P] [US1] Integrar Neon PostgreSQL según el contrato y el incremento `specs/019-neon-postgresql/`.
- [ ] T012 [P] [US1] Integrar Upstash Redis según el contrato y el incremento `specs/020-upstash-redis/`.
- [ ] T013 [P] [US1] Integrar CloudAMQP RabbitMQ según el contrato y el incremento `specs/021-cloudamqp-rabbitmq/`.
- [ ] T014 [P] [US1] Integrar Backblaze B2 según el contrato y el incremento `specs/022-backblaze-b2/`.
- [ ] T015 [P] [US1] Integrar Resend según el contrato y el incremento `specs/023-resend-correo/`.
- [ ] T016 [P] [US1] Integrar OpenStreetMap según el contrato y el incremento `specs/024-openstreetmap-cartografia/`.
- [ ] T017 [P] [US1] Integrar OSRM según el contrato y el incremento `specs/025-osrm-rutas/`.

## Fase 4 — US2 · Demostrar escalado y dependencias

- [ ] T018 [US2] Preparar evidencias de Fargate, caché y lectura en `docs/02-arquitectura-software/despliegue-hibrido-aws.md` y verificar los perfiles de la evaluación en la nube.

## Fase 5 — US3 · Reproducir la entrega

- [ ] T019 [US3] Integrar GitHub Actions y pruebas híbridas desde `specs/026-github-actions-pruebas/`.

## Fase final — Validación

- [ ] T020 Revisar los contratos integrados, comprobar la configuración y documentar las verificaciones pendientes en `specs/011-despliegue-hibrido-aws/convergencia.md`.

## Dependencias y orden

T001 y T002 fijan el contrato. Los incrementos de US1 escriben archivos independientes. T018 y T019 usan los outputs del entorno. T020 distingue configuración verificada y pruebas remotas pendientes.
