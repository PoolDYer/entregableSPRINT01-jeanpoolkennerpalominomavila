# Plan de implementación — SIFITUR Huamanga

## Resumen

Construir la primera versión web desde el Sprint 01. Entregar incrementos de
identidad, padrón, operativos, fiscalización, subsanación, consulta y reportes en
la misma rama. Relacionar los resultados locales con los escenarios EQ.

## Contexto técnico

- API NestJS y TypeScript, validación de entradas, Swagger y PostgreSQL 16 con SQL
  parametrizado y migraciones versionadas. Sesión JWT breve y renovación rotativa.
- Redis 7 para cache-aside de la lectura pública con TTL de 60 segundos y claves
  ligadas al día de Lima y a la versión de publicación. En un fallo de caché,
  se consulta la réplica solo si alcanzó la versión de la primaria, y la primaria
  cuando la réplica está atrasada o fuera de servicio.
- RabbitMQ con publicador de outbox y trabajador. S3 compatible para originales y
  PDF; SMTP de prueba mediante Mailpit. Puertos de almacenamiento y notificación.
- Portal ciudadano Next.js con consulta en el servidor; React SPA para el trabajo
  institucional y del administrado. Datos sintéticos en desarrollo.
- Jest, Supertest/HTTP, compresión/latencia observada con k6 y GitHub Actions.

## Comprobación constitucional

| Principio | Diseño comprobable |
|---|---|
| I. Especificación previa | Versionar spec, plan, tareas y análisis antes de tocar implementación. |
| II. Límites | Cada módulo gestiona sus persistencias. Inspecciones usa dominio, aplicación, puertos y adaptadores. |
| III. Seguridad y auditoría | Guardias JWT/rol, autorización de recursos, bitácora transaccional y trigger de solo anexado. |
| IV. Datos | Identificador de operación y versión únicos, migraciones, integridad, outbox, S3 y Redis con fallback. |
| V. Calidad | Compilar, probar, publicar OpenAPI, medir y revisar según los EQ. Registrar diferencias frente a metas. |

## Estructura

| Área | Ruta |
|---|---|
| Composición e infraestructura | `src/main.ts`, `src/app.module.ts`, `src/infra/`, `migrations/`, `compose.yml` |
| Procesos de negocio | `src/identidad/`, `src/padron/`, `src/operativos/`, `src/inspecciones/`, `src/subsanaciones/` |
| Proyección y análisis | `src/consulta/`, `src/indicadores/`, `src/auditoria/`, `src/worker.ts` |
| Aplicaciones web | `web/` (SPA), `publico/` (SSR) |
| Verificación | `tests/`, `.github/workflows/ci.yml`, `evidencias/sprint02/` |

## Diseño y pruebas

La primera transacción registra inspección, custodia referenciada, auditoría y
outbox. El trabajador publica y consume trabajos recuperables. Una segunda
transacción registra acta y solicitud de notificación. La entrega de correo
puede reintentarse después. La foto y la firma se custodian en S3, sus
huellas SHA-256 se guardan en PostgreSQL y se comprueban antes de confirmar.
El PDF se custodia en S3 y su huella se coteja en la descarga. La verificación
externa de padrón se encola en la transacción de alta o edición y se intenta
fuera de la solicitud, con estado de revisión tras tres fallos. El esquema y las operaciones se detallan en
[modelo](data-model.md) y [contratos](contracts/README.md).

La primera prueba de carga usa 1 200 rpm, 95 % lecturas QR y 5 % escrituras de
metadatos. Los percentiles de lectura y escritura se calculan en 30 minutos
posteriores a los 5 minutos de calentamiento. La rampa de estrés hasta 2 000 VUs
es otro escenario. Rendimiento, configuración de producción y disponibilidad
anual se informan con sus condiciones y evidencia. Una medición de laboratorio
insuficiente o un criterio fallido permanece explícito en convergencia.

## Evidencia de trazabilidad refinada

| Regla | Verificación |
|---|---|
| Reintento idéntico, conflicto 409 y evidencia inválida 422 | [Regresión HTTP](../../tests/integracion.mjs) |
| Formalidad documental y límites de vencimiento en Lima | [Reglas](../../tests/reglas.spec.ts) y [pruebas de persistencia](../../tests/integracion.spec.ts) |
| Exactamente un evento por confirmación y bloqueo de UPDATE/DELETE | [Aserciones y rechazo en HTTP/PostgreSQL](../../tests/integracion.mjs) |
| Evento de alta y cambio de cuenta, reversión ante fallo y vencimiento de caché | [Pruebas de persistencia](../../tests/integracion.spec.ts) |
| Foto, firma, acta y restauración por SHA-256 | [Restauración](../../tests/recuperacion.mjs) |
| Sustitución de almacenamiento y análisis de consumo | [Sustitución por puerto](../../tests/reglas.spec.ts) y [fórmulas, magnitudes y supuestos del cálculo mensual](../../evidencias/sprint02/base-datos-y-cache.md#costos-y-capacidad) |
