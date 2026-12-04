# Plan de implementación — SIFITUR Huamanga

## Resumen

Construir la primera versión web desde el Sprint 01. Entregar incrementos de
identidad, padrón, operativos, fiscalización, subsanación, consulta y reportes en
la misma rama. Relacionar los resultados locales con los escenarios EQ.

## Contexto técnico

- API NestJS y TypeScript, validación de entradas, Swagger y PostgreSQL 16 con SQL
  parametrizado y migraciones versionadas. Sesión JWT breve y renovación rotativa.
- Redis 7 para cache-aside de la lectura pública. Fuentes PostgreSQL y vigencia
  institucional controlan la formalidad. Las pruebas locales registran fallback.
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
puede reintentarse después. El esquema y las operaciones se detallan en
[modelo](data-model.md) y [contratos](contracts/README.md).

La primera prueba de carga usa 1 200 rpm y mezcla 95/5; se mide por tipo de
solicitud y con 30 min de ventana objetivo. La rampa de estrés hasta 2 000 VUs
es otro escenario. Rendimiento, configuración de producción y disponibilidad
anual se informan con sus condiciones y evidencia. Una medición de laboratorio
insuficiente o un criterio fallido permanece explícito en convergencia.
