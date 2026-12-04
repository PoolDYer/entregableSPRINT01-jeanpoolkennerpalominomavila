# Plan de implementación — Rediseño integral de interfaces SIFITUR Huamanga (Stitch v2)

**Fecha** 2026-12-04 · **Especificación** [spec.md](spec.md)

## Resumen

Actualizar integralmente ambos paquetes frontend (`publico/` en Next.js App Router y `web/` en React + Vite) para reflejar con fidelidad visual y estructural las **13 pantallas** y el **Sistema de Diseño SIFITUR Huamanga v2.0.0** del proyecto Stitch `projects/682234370921757919` (`MIGRATED COPY of Plataforma SIFITUR Huamanga UI/UX`), preservando la operación SSR sin JavaScript en `publico/`, los contratos REST del Sprint 02 y la compatibilidad con la suite de pruebas y arquitectura del repositorio.

## Contexto técnico

- **Lenguaje y versiones**: Node.js >= 20, Next.js 15.5 (`publico/`), React 19.1 + Vite 6.3 (`web/`), TypeScript 5.9 (`src/`).
- **Dependencias**: Sin nuevas dependencias externas; fuentes `Plus Jakarta Sans`, `Instrument Sans` y `Material Symbols Outlined`, librería `qrcode` en `web/` para generación real de placas QR.
- **Persistencia e integraciones**: API NestJS (`/api/v1`), PostgreSQL, Redis, S3 y RabbitMQ sin cambios en contratos ni reglas de dominio.
- **Pruebas y despliegue**: `npm run build`, `npm run build:web`, `npm test` (Jest), verificación responsiva `390px` y `1440px`, verificación SSR sin JS.
- **Restricciones y objetivos**: 0 regresiones en Sprint 02, 0 desbordamiento horizontal, accesibilidad por teclado, fidelidad total a paleta `#FBF9F6` / `#002622` / `#7C5713` / `#0F2421`.

## Comprobación constitucional

| Principio | Evidencia o acción |
|---|---|
| I. Especificar antes de implementar | `spec.md`, `checklists/requirements.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/pantallas.md` y `tasks.md` generados antes de editar código. |
| II. Monolito modular con dependencias hacia el dominio | No se modifica el dominio ni los adaptadores de `src/`; los cambios se circunscriben a presentación (`publico/` y `web/`). |
| III. Autorización, privacidad y auditoría | `publico/` solo muestra campos públicos autorizados; `web/` mantiene JWT, RBAC por rol y bitácora de solo lectura. |
| IV. Integridad y continuidad de los datos | Conserva cálculo SHA-256 en cliente para evidencias, idempotencia de inspección y lectura pública tolerante a fallos. |
| V. Evidencia de calidad reproducible | Validación de compilación de backend y ambos frontends más ejecución de pruebas Jest al cierre. |

## Estructura del proyecto

### Documentos de la funcionalidad

- [spec.md](spec.md)
- [checklists/requirements.md](checklists/requirements.md)
- [research.md](research.md)
- [data-model.md](data-model.md)
- [contracts/pantallas.md](contracts/pantallas.md)
- [quickstart.md](quickstart.md)
- [tasks.md](tasks.md)

### Código fuente a intervenir

- `publico/app/estilos.css`, `publico/app/layout.js`, `publico/app/directorio.js`, `publico/app/page.js`, `publico/app/directorio/page.js`, `publico/app/qr/[id]/page.js`
- `web/index.html`, `web/src/estilos.css`, `web/src/main.jsx`, `web/src/vistas.jsx` (y subcomponentes modulares si mejora la claridad en `web/src/`)

## Fases

1. **Investigación y diseño**: Completada (`research.md`, `data-model.md`, `contracts/pantallas.md`, `quickstart.md`).
2. **Portal Público (`publico/`)**: Aplicar tokens v2.0.0 y rediseñar Inicio Ciudadano, Directorio Público y Ficha QR manteniendo SSR puro.
3. **Consola Institucional y Móvil (`web/`)**: Aplicar tokens v2.0.0 y rediseñar las 10 vistas (Acceso split-screen, Coordinador Operativos, Expedientes/Sanciones PAS, Emisión de Credenciales QR, Portal Prestador, Mis Rutas Móvil, Inspección 4 Pasos, Historial/Actas Móvil, Soporte POLTUR Móvil, Administración RBAC y Bitácora).
4. **Verificación y Convergencia**: Compilación completa, pruebas Jest, revisión de accesibilidad/responsive y actualización de tareas.

## Excepciones y complejidad

Ninguna violación constitucional. Los elementos puramente ilustrativos de Stitch (p. ej. integración RENIEC/PIDE externa o teléfono de emergencia POLTUR) se muestran como guía institucional/informativa sin simular llamadas falsas a servicios externos inexistentes.
