# Tareas — SIFITUR Sprint 02

## Fase 1 — Fundamentos

- [x] T001 Configurar NestJS, PostgreSQL, Redis, RabbitMQ, S3 y SMTP local en `package.json`, `compose.yml`, `src/infra/` y `src/main.ts`. SC-005.
- [x] T002 Versionar el esquema e inmutabilidad de `Auditoria.id` de `data-model.md` en `migrations/001-base.sql` y `src/auditoria/`. FR-003, SC-003.

## Fase 2 — US1 · Identidad

- [x] T003 [US1] Implementar alta, sesión rotativa, RBAC y revocación en `src/identidad/`. FR-001, FR-002, SC-003.
- [x] T004 [US1] Implementar `Recuperacion.tokenHash` de `data-model.md` con enlace temporal de un uso, respuesta uniforme y revocación en `src/identidad/`. FR-014.

## Fase 3 — US2 · Padrón

- [x] T005 [US2] Implementar CRUD con historial, titularidad y modo degradado de verificación en `src/padron/`. FR-004, SC-004.
- [x] T006 [US2] Revisar vigencias y generar `Aviso.clave` de `data-model.md` sin duplicados en `src/padron/`. FR-005.

## Fase 4 — US3 · Riesgo y operativos

- [x] T007 [US3] Incorporar indicadores de riesgo y política autorizada versionada en `src/padron/`. FR-006, SC-004.
- [x] T008 [US3] Validar operativo y `Ruta.version` de `data-model.md`, asignación y lectura por inspector en `src/operativos/`. FR-007.

## Fase 5 — US4 · Fiscalización

- [x] T009 [US4] Crear agregado, casos de uso y puertos. Persistir `Inspeccion.operacion` de `data-model.md`, borrador, confirmación y T1 en `src/inspecciones/`. FR-008, FR-003.
- [x] T010 [US4] Validar y custodiar `Evidencia.sha256` de `data-model.md`, con originales S3 y autorización en `src/inspecciones/`. FR-009, SC-002.
- [x] T011 [US4] Emitir acta y T2, publicar RabbitMQ, tramitar aviso y anular con auditoría en `src/worker.ts` y `src/inspecciones/`. FR-010, FR-003, SC-002.

## Fase 6 — US5 · Descargos

- [x] T012 [US5] Gestionar expediente, titularidad, prueba, vencimiento y decisión en `src/subsanaciones/`. FR-011, SC-003.

## Fase 7 — US6 · Portal público

- [x] T013 [US6] Proyectar directorio y QR con cache-aside, invalidación y fallback en `src/consulta/` y portal SSR en `publico/`. FR-012, SC-001, SC-003.

## Fase 8 — US7 · Operación institucional

- [x] T014 [US7] Proveer agregados, mapa de calor, exportaciones y bitácora consultable en `src/indicadores/`, `src/auditoria/` y `web/`. FR-003, FR-013.
- [x] T015 [US7] Conectar todos los recorridos privados en la SPA `web/`. FR-001, FR-002, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, FR-013, FR-014, SC-005.

## Fase 9 — Validación

- [x] T016 Ejecutar Jest, cobertura, integración/compilación y configurar CI en `tests/` y `.github/workflows/ci.yml`. SC-002, SC-003, SC-004, SC-005.
- [x] T017 Generar OpenAPI y mapa de trazabilidad del Sprint en `evidencias/sprint02/`. SC-005.
- [x] T018 Medir carga mixta 1 200 rpm y estrés hasta 2 000 VUs desde `tests/carga/`. Registrar consumo y resultados en `evidencias/sprint02/`. SC-001, SC-004.
- [x] T019 Ejecutar convergencia y registrar verificaciones y pendientes de entorno en `evidencias/sprint02/`. SC-001, SC-002, SC-003, SC-004, SC-005.

**Orden lógico:** fundamentos → identidad y padrón → operativos → fiscalización →
descargos → portales y reportes → validación. Publicación y validación pueden
comenzar sobre cada incremento y se repiten de extremo a extremo antes de cerrar.

## Fase 10 — Hallazgos de convergencia

- [x] T020 Completar EQ-11 mediante una tarea persistida de verificación en `src/padron/` y una migración en `migrations/`. La recepción del padrón deja estado pendiente y el trabajador intenta verificar sin retener la petición. Registrar revisión manual tras tres fallos y verificar timeout y recuperación. FR-004, SC-004.
- [x] T021 Publicar esquemas de entrada y errores esperados de las rutas REST en `src/infra/` y `evidencias/sprint02/openapi.json`. Verificar que los esquemas provienen de la validación aplicada por los controladores. SC-005.
- [x] T022 Consolidar evidencia de failover, fallback de Redis, restauración, TLS de laboratorio e inventario de consumo mediante `tests/calidad.mjs`, `tests/recuperacion.mjs`, `tests/tls-local.mjs` y `evidencias/sprint02/`. SC-002, SC-003, SC-004.
- [x] T023 Completar ADR-003 y RC08 con una réplica PostgreSQL local y lectura condicionada a versión en `compose.replica.yml`, `src/infra/`, `src/consulta/` y `tests/replica.mjs`. Probar replay, consistencia de una revocación y fallback a la primaria. SC-001, SC-003.
- [x] T024 Completar la recuperación de T1 y el límite de reintentos de entrega en `src/worker.ts`, `migrations/` y `tests/integracion.mjs`. Verificar que una caída del trabajador no pierde la inspección confirmada y que el fallo persistente de envío conserva el acta. FR-010, SC-002, SC-004.
- [x] T025 Materializar la separación del módulo de referencia de ADR-002. Separar composición, adaptador PostgreSQL y controlador en `src/inspecciones/inspecciones.module.ts`, `src/inspecciones/infraestructura/` y `src/inspecciones/presentacion/`. Verificar dependencias del núcleo y la regresión HTTP. FR-008–FR-010, SC-004.


## Fase 11 — Convergencia de la entrega definitiva

- [x] T026 [US3] Incorporar la fecha de evaluación requerida por RF07 al resultado de riesgo, incluso si queda pendiente. Verificar cálculo y fecha en `src/padron/vigencia.ts`, el contrato generado y `tests/reglas.spec.ts` y `tests/integracion.mjs`. FR-006, SC-005.
- [x] T027 Ejecutar de nuevo la medición de 30 minutos a 1 200 rpm, con 5 minutos de calentamiento, y el estrés de 2 000 VU en corridas separadas contra la revisión final con réplica y Redis. Registrar revisión Git, umbrales y consumo en `evidencias/sprint02/`. SC-001, SC-004.
- [x] T028 Verificar el cierre de T026 y T027 con los artefactos de Spec Kit y declarar cualquier condición institucional pendiente en `specs/001-plataforma-base-padron-inspecciones-qr/convergencia.md`. SC-002, SC-003, SC-004, SC-005.

- [x] T029 Alinear `spec.md`, `plan.md` y el contrato con la auditoría independiente de Spec Kit. Explicitar TTL, campos públicos, ventana de medición, verificación asíncrona y regla de réplica, fecha de RF07 y custodia SHA-256 para foto, firma y acta. Vincular las pruebas de reglas, HTTP, recuperación y costos a cada criterio. FR-006, FR-008, FR-009, FR-010, FR-012, SC-001, SC-003, SC-004.
- [x] T030 Acreditar en `tests/integracion.spec.ts` que un fallo de auditoría deshace los cambios de cuenta y que una clave de caché vence, pierde su proyección y se reconstruye. FR-002, FR-003, FR-012, SC-003.

- [x] T031 Cerrar la segunda revisión de Spec Kit. Precisar códigos de QR y evidencia, plazo de descargo, resultado de riesgo y umbrales por corrida en `spec.md`, `plan.md` y `contracts/README.md`. Añadir casos de cardinalidad de auditoría de cuenta en `tests/integracion.spec.ts` y verificar antes de T028. FR-002, FR-003, FR-006, FR-009, FR-011, FR-012, SC-001, SC-003, SC-004.

## Fase 12 — Convergencia de la verificación local

- [x] T032 Reproducir SC-002 en la instancia local arrancada desde `.env`: adaptar `tests/recuperacion.mjs` para recuperar desde la base PostgreSQL y el depósito S3 configurados en ese laboratorio, conservar los valores predeterminados y limitar el ensayo al Compose local. Verificar que la restauración en una copia temporal conserva las huellas SHA-256 de foto, firma y acta. Registrar el comando en `quickstart.md` y el resultado en `convergencia.md`. SC-002, principio V (cumplimiento parcial).
