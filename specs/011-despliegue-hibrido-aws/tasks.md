# Tareas — Despliegue híbrido de SIFITUR

## Fase 1 — Preparación

- [x] T001 Especificar el alcance y la evaluación en `specs/011-despliegue-hibrido-aws/spec.md`.
- [x] T002 Definir el contrato de configuración y la revisión constitucional en `specs/011-despliegue-hibrido-aws/contracts/configuracion.md` y `specs/011-despliegue-hibrido-aws/plan.md`.

## Fase 2 — Fundamentos

- [x] T003 Integrar los parámetros compartidos en `infra/aws-hybrid/contexto.tf` y preparar los checkouts separados.

## Fase 3 — US1 · Flujos en la nube

- [x] T004 [P] [US1] Integrar AWS ALB y red según el contrato y el incremento `specs/012-aws-alb-red/`.
- [x] T005 [P] [US1] Integrar AWS Certificate Manager según el contrato y el incremento `specs/013-aws-acm/`.
- [x] T006 [P] [US1] Integrar Amazon ECR según el contrato y el incremento `specs/014-aws-ecr/`.
- [x] T007 [P] [US1] Integrar AWS ECS Fargate según el contrato y el incremento `specs/015-aws-ecs-fargate/`.
- [x] T008 [P] [US1] Integrar AWS Secrets Manager e IAM según el contrato y el incremento `specs/016-aws-secrets-manager/`.
- [x] T009 [P] [US1] Integrar AWS CloudWatch según el contrato y el incremento `specs/017-aws-cloudwatch/`.
- [x] T010 [P] [US1] Integrar Cloudflare Pages según el contrato y el incremento `specs/018-cloudflare-pages/`.
- [x] T011 [P] [US1] Integrar Neon PostgreSQL según el contrato y el incremento `specs/019-neon-postgresql/`.
- [x] T012 [P] [US1] Integrar Upstash Redis según el contrato y el incremento `specs/020-upstash-redis/`.
- [x] T013 [P] [US1] Integrar CloudAMQP RabbitMQ según el contrato y el incremento `specs/021-cloudamqp-rabbitmq/`.
- [x] T014 [P] [US1] Integrar Backblaze B2 según el contrato y el incremento `specs/022-backblaze-b2/`.
- [x] T015 [P] [US1] Integrar Resend según el contrato y el incremento `specs/023-resend-correo/`.
- [x] T016 [P] [US1] Integrar OpenStreetMap según el contrato y el incremento `specs/024-openstreetmap-cartografia/`.
- [x] T017 [P] [US1] Integrar OSRM según el contrato y el incremento `specs/025-osrm-rutas/`.

## Fase 4 — US2 · Demostrar escalado y dependencias

- [ ] T018 [US2] Activar el perfil con DNS, certificado, secretos y permisos de las cuentas de evaluación. Registrar evidencias de Fargate, caché, réplica, Playwright y k6 según `docs/02-arquitectura-software/despliegue-hibrido-aws.md`.

## Fase 5 — US3 · Reproducir la entrega

- [x] T019 [US3] Integrar GitHub Actions y pruebas híbridas desde `specs/026-github-actions-pruebas/`.

## Fase final — Validación

- [x] T020 Revisar los contratos integrados, comprobar la configuración y documentar las verificaciones pendientes en `specs/011-despliegue-hibrido-aws/convergencia.md`.

## Dependencias y orden

T001 y T002 fijan el contrato. Los incrementos de US1 escriben archivos independientes. T018 y T019 usan los outputs del entorno. T020 distingue configuración verificada y pruebas remotas pendientes.

## Fase 6 — Convergencia de la validación

- [ ] T021 Conciliar el alcance de k6 con las restricciones de la Constitución V y su gobernanza. Registrar una decisión con alcance y evidencia, conservando las pruebas de carga en un entorno controlado según FR-005 y SC-004 (contradicts).
- [ ] T022 Confirmar que existen los entornos GitHub `aws-hibrido` y `cloudflare-pages`, que sus variables y permisos concuerdan con el contrato, y que la cuenta AWS de evaluación admite las operaciones previstas según FR-001, FR-005 y `specs/016-aws-secrets-manager/spec.md` (partial).
- [ ] T023 Extender la prueba híbrida para descargar el PDF del acta con un rol autorizado y verificar el tipo de contenido y la firma de formato `%PDF-`, según FR-004 y SC-001 (partial).
- [ ] T024 Registrar y comprobar la revisión realmente desplegada en API, portal y Pages en los artefactos remotos, con un campo separado para el SHA que ejecuta las pruebas, según SC-004 y `specs/026-github-actions-pruebas/spec.md` (partial).
- [ ] T025 Mostrar en la consola la atribución OpenStreetMap con acceso visible a su licencia, incluso si se dibuja geometría OSRM sin teselas, según `specs/024-openstreetmap-cartografia/spec.md` (partial).
- [ ] T026 Agregar al flujo de Playwright una ruta sintética de dos visitas que compruebe la geometría y un caso de respuesta de error que conserve los puntos, según `specs/025-osrm-rutas/spec.md` y el principio V (partial).
- [ ] T027 Añadir criterios observables por proveedor a los incrementos 012–026 y vincular la evidencia al criterio correspondiente, según el principio I y los SC-001 de cada incremento (partial).
- [x] T028 Preparar `.env.hibrido.example` con campos por panel, comprobar que `.env.hibrido` es privado y documentar su uso conforme a FR-006 y SC-004.
