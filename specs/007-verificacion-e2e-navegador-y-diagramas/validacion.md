# Validación de entrega — Verificación E2E en navegador real y diagramas

**Fecha** 2026-12-04  
**Especificación** [spec.md](spec.md) · **Plan** [plan.md](plan.md) · **Tareas** [tasks.md](tasks.md)

## 1. Prueba E2E real en Chrome (`py tests/interfaces-stitch.py`)

- **Resultado:** **Aprobada (`E2E_EXIT=0`)** — *"Trece vistas verificadas de extremo a extremo en Chrome contra API, worker y Docker reales."*
- **Infraestructura ejercitada en vivo:** PostgreSQL 16, Redis 7, RabbitMQ 3 + `dist/worker.js`, LocalStack S3, Mailpit, API NestJS (`dist/main.js`), `publico/` (`next start`) y `web/` (`vite`).
- **Hallazgo real detectado y corregido durante el E2E:**
  - En viewport móvil (`390 px`), `scrollWidth` superaba a `innerWidth` (`422 px` vs `390 px`) cuando las ligaduras de `Material Symbols Outlined` (`.icono-ms`) se renderizaban con ancho de texto sin acotar, y los `@media` usaban `grid-template-columns: 1fr` en lugar de `minmax(0, 1fr)`.
  - Se corrigió en [publico/app/estilos.css](../../publico/app/estilos.css) y [web/src/estilos.css](../../web/src/estilos.css) fijando `width: 1em; height: 1em; overflow: hidden;` en `.icono-ms` y `minmax(0, 1fr)` en las grillas responsivas.
- **Cobertura verificada en Chrome:**
  1. `publico/` con JavaScript desactivado (`390x844`): inicio (`/`), foco por teclado en `"Ir al contenido"`, búsqueda hacia `/directorio` (sin filtrar RUC en tarjetas), estado vacío POLTUR, verificación QR vigente (`/qr/:id`) y código inválido (`/qr/inexistente-*`).
  2. `web/` multi-rol (`390x844` móvil y `1440x900` escritorio): portal de ingreso dual, Coordinador (`Operativos y rutas` en 4 pasos, `Credenciales y QR` con `qrcode`, `Expedientes y Sanciones` fijando plazo y evaluando `Subsanaciones`), Inspector (`Mis Rutas` Lista/Mapa GPS, `Inspección` en 4 pasos con fotografía/firma SHA-256 y confirmación hasta emisión `EMITIDA` por el worker, `Actas Firmadas Digitalmente` y `Asistencia Policial en Operativo`), Prestador (`Mi expediente de fiscalización` con envío de descargo y archivos) y Admin TI (`Usuarios y Accesos` con alta/edición/desactivación y `Bitácora de Auditoría`).

## 2. Validación de diagramas Archify (`node scripts/verificar-diagramas.mjs`)

- **Estado:** **Bloqueado por condición del entorno Git del directorio de trabajo (`T002`/`T003` sin completar).**
- **Detalle técnico exacto:** El directorio del proyecto fue extraído sin carpeta `.git` propia y existe `C:/Users/tranp_3bhil36/Desktop/.git` en el directorio padre. Al ejecutar `archify.mjs finalize ... --repo-root .`, Archify detecta `gitTopLevel = C:/Users/tranp_3bhil36/Desktop` y aborta la etapa `validate` con:
  `repository-evidence/root-not-top-level: Evidence root must be the Git top-level directory: C:/Users/tranp_3bhil36/Desktop`.
- **Integridad conservada:** No se alteraron hashes ni recibos manualmente ni se relajó `scripts/verificar-diagramas.mjs`. Para ejecutar `archify.mjs finalize` legítimamente se debe clonar o abrir el proyecto en la raíz real de su repositorio Git.

## 3. Regresión posterior al último cambio

- **`npx tsc --noEmit`**, **`npx tsc -p tsconfig.test.json --noEmit`**, **`npm run build`**, **`npm run build:web`** y **`npm test`**: ejecutados y verificados tras los últimos cambios (registrado en el informe de entrega).
