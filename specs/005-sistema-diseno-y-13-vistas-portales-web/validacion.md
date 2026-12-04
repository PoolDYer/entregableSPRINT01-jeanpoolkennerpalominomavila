# Validación de entrega — Rediseño integral SIFITUR Huamanga (Stitch v2)

**Fecha** 2026-12-04  
**Especificación** [spec.md](spec.md) · **Plan** [plan.md](plan.md) · **Tareas** [tasks.md](tasks.md)

## Resultados de compilación y pruebas

- **`npm run build:web`**: Exitoso (`exit code 0`).
  - `web` (`vite build`): 74 módulos transformados (`dist/index.html`, CSS `14.60 kB`, JS `313.81 kB`).
  - `publico` (`next build`): compilado sin errores, 5 páginas generadas (`/`, `/_not-found`, `/directorio`, `/qr/[id]`, `/verificar`).
- **`npm run build`**: Exitoso (`exit code 0`, `tsc -p tsconfig.build.json`).
- **`npm test`**: Exitoso (`exit code 0`, `jest --runInBand`).
  - Suites aprobadas: `tests/reglas.spec.ts`, `tests/arquitectura.spec.ts`, `tests/validacion.spec.ts` (17 pruebas aprobadas).
  - Suite omitida: `tests/integracion.spec.ts` (5 pruebas omitidas por requerir infraestructura/entorno local activo de integración).

## Cobertura de pantallas (13/13)

- **Portal Público (`publico/`, SSR sin JS)**: Inicio Ciudadano (`/`), Directorio Público (`/directorio`), Ficha Pública QR (`/qr/:id`).
- **Consola Institucional y Móvil (`web/`)**: Acceso Institucional split-screen, Consola del Coordinador (Operativos y Rutas), Expedientes y Sanciones Administrativas (PAS / Subsanaciones), Emisión de Credenciales y Códigos QR, Portal del Prestador, Mis Rutas del Inspector (Móvil), Registro de Inspección en 4 Pasos, Historial y Actas Digitales, Soporte POLTUR y Protocolo de Campo, Administración de Usuarios, Roles RBAC y Bitácora de Auditoría.

## Observación sobre entorno en vivo

La ejecución de pruebas end-to-end en navegador contra servicios Docker/API/Postgres/Redis/RabbitMQ (`tests/interfaces-stitch.py`) no se ejecutó en esta sesión al no haberse levantado los servicios backend locales.
