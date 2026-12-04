# Validación de entrega — Suite integral de pruebas unitarias reales

**Fecha** 2026-12-04  
**Especificación** [spec.md](spec.md) · **Plan** [plan.md](plan.md) · **Tareas** [tasks.md](tasks.md)

## Resultados de pruebas (`npm run test:cov`)

### Corrida unitaria sin Docker (`npm run test:cov`)
- **Suites aprobadas (8/8 unitarias, 54/54 pruebas aprobadas):**
  - `tests/reglas.spec.ts`
  - `tests/arquitectura.spec.ts`
  - `tests/validacion.spec.ts`
  - `tests/identidad.spec.ts`
  - `tests/padron-y-consulta.spec.ts`
  - `tests/operacion-y-reportes.spec.ts`
  - `tests/frontend-publico.spec.tsx`
  - `tests/frontend-web.spec.tsx`
- **Suite omitida por requerir Docker Compose (`JEST_INTEGRACION=1`):** `tests/integracion.spec.ts` (5 pruebas).
- **Cobertura Jest (`src/**/*.ts` sin servicios en vivo):** Statements `62.03%`, Branches `39.67%`, Functions `31.19%`, Lines `63.42%` (los archivos `infraestructura/*.ts` requieren `JEST_INTEGRACION=1`).

### Corrida completa con Docker activo (`JEST_INTEGRACION=1 npm run test:cov`)
- **Suites aprobadas:** `9 passed, 9 total` (`tests/integracion.spec.ts` + 8 suites unitarias).
- **Pruebas aprobadas:** `59 passed, 59 total` (`0 skipped`).
- **Cobertura global (`src/**/*.ts`):** Statements `85.03%` (`1102/1296`), Branches `74.51%` (`231/310`), Functions `76.67%` (`263/343`), Lines `87.5%` (`854/976`).
- **Compilación (`npm run build` y `npm run build:web`):** ambos exitosos (`exit code 0`).

## Resumen de integraciones (implementadas vs faltantes)

### Integraciones implementadas
1. **PostgreSQL + réplica opcional (`DB_LECTURA_URL`)**, migraciones y transacciones (`src/infra/db.ts`, `src/infra/replica.ts`).
2. **Redis (`REDIS_URL`)** para caché pública con TTL 60s y degradación `SIN_REDIS` (`src/modules/consulta/infraestructura/cache.ts`).
3. **RabbitMQ (`AMQP_URL`) + Worker** (`src/worker.ts`) para emisión durable de actas PDF y envío de notificaciones.
4. **S3 (`S3_ENDPOINT`)** para custodia de fotos, firmas, descargos y actas PDF con verificación SHA-256.
5. **Correo institucional / Resend (`RESEND_API_KEY`, `EMAIL_FROM` o `SMTP_*`)** para recuperación de contraseña y envío de actas PDF.
6. **Portales `publico/` y `web/` ↔ API REST `/api/v1/*`** con JWT, rotación de refresh y códigos QR reales (`qrcode`).
7. **Puerto HTTP opcional de verificación RUC (`VERIFICACION_URL`)** con estado `PENDIENTE` por defecto (`src/modules/padron/verificador.ts`).

### Integraciones faltantes y motivo técnico/normativo
1. **PIDE / RENIEC / SUNAT (Clave SOL) / MINCETUR / DNIe**: No hay endpoints ni certificados productivos ni convenios operativos de la entidad en el repositorio ([05-restricciones.md](../../docs/01-analisis-de-sistema/05-restricciones.md) y Constitución Principio V).
2. **GIS externo (OpenStreetMap tiles) y GPS en vivo (WebSockets)**: El sistema usa coordenadas y GeoJSON propios con renderizado SVG para no depender de servicios externos ni telemetría móvil nativa fuera del alcance Sprint 02 ([validacion.md](../../specs/002-ui-inicial-consulta-qr-y-consola-operativa/validacion.md)).
3. **Despacho en tiempo real con POLTUR**: Sin API oficial de la Comisaría de Turismo; solo enlace telefónico y protocolo en `web/`.
4. **Política oficial `POLITICA_RIESGO`, Resoluciones Directorales PAS (multas UIT) y Reporte Ciudadano (`POST /publico/reportes`)**: La Constitución prohíbe inventar ponderaciones/multas sin norma aprobada, y las resoluciones PAS / reporte ciudadano de Stitch v2 aún no tienen tablas SQL ni endpoints backend.
5. **Cola Offline (IndexedDB / Service Worker) en móvil**: Descartada en el alcance original porque [03-requisitos-funcionales.md](../../docs/01-analisis-de-sistema/03-requisitos-funcionales.md) exige confirmación en línea del servidor.
