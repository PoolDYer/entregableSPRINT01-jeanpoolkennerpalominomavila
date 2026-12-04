# Plan de implementación — Verificación E2E en navegador real y validación de diagramas

**Fecha** 2026-12-04 · **Especificación** [spec.md](spec.md)

## Resumen

Completar los dos frentes de verificación pendientes del proyecto: (1) refinalizar legítimamente con Archify CLI los dos diagramas con recibo SHA-256 desactualizado (`arquitectura-alto-nivel` y `arquitectura-monolitica-sifitur`), reexportar sus SVG/PNG/JPG oficiales y verificar `node scripts/verificar-diagramas.mjs` en `0` errores; y (2) actualizar `tests/interfaces-stitch.py` a los textos y flujos vigentes de las 13 vistas (`publico/` SSR sin JS + `web/` SPA multi-rol) y ejecutar la prueba E2E real en Chrome contra Docker, API, worker y servidores frontend activos.

## Contexto técnico

- **Lenguaje y herramientas:** Node.js 24, Python 3 + Playwright (`sync_api`), Google Chrome / Microsoft Edge headless, Archify CLI 3.2.0 (`$env:TEMP/sifitur-diagram-tools`), Docker Compose.
- **Servidores involucrados en E2E:** API NestJS (`dist/main.js`), Worker RabbitMQ (`dist/worker.js`), Portal ciudadano Next.js (`publico/`), Consola operativa Vite (`web/`).
- **Restricciones y objetivos:** Ninguna edición manual de `.finalize-summary.json` ni relajamiento de `verificar-diagramas.mjs`; Cero simulaciones en el recorrido Playwright.

## Comprobación constitucional

| Principio | Evidencia o acción pendiente |
|---|---|
| **I. Especificar antes de implementar** | Spec Kit (`spec.md`, `plan.md`, `tasks.md`) definido previo a modificar diagramas o E2E. |
| **II–IV. Integridad arquitectónica y datos** | Sin cambios al dominio; se valida el circuito completo API + worker + PostgreSQL + S3 + Redis + Mailpit desde navegador real. |
| **V. Evidencia de calidad reproducible** | Salida exacta de `node scripts/verificar-diagramas.mjs`, `py tests/interfaces-stitch.py`, `npm run build`, `npm run build:web` y `npm test` registrada en `validacion.md`. |

## Estructura del proyecto

### Documentos de la funcionalidad

- [spec.md](spec.md) — Requisitos funcionales (`FR-001`–`FR-005`) y criterios de éxito (`SC-001`–`SC-003`).
- [research.md](research.md) — Causa raíz de recibos Archify y desfase v1→v2 de `tests/interfaces-stitch.py`.
- [tasks.md](tasks.md) — Lista ordenada de ejecución (`T001`–`T007`).
- [validacion.md](validacion.md) — Acta de resultados reales tras la ejecución final.

### Código y artefactos modificados

- `.archify/sifitur-20261106-082100/arquitectura-alto-nivel/` y `arquitectura-monolitica-sifitur/` (salida HTML y recibos generados por `archify.mjs finalize`) + `img/` y `diagrams/` actualizados por script.
- `tests/interfaces-stitch.py` (actualizado a las 13 vistas v2).

## Fases

1. **Investigación y especificación (Spec Kit):** Diagnóstico de hashes en `.archify/` y mapeo exacto de selectores en `publico/` y `web/`.
2. **Diagramas Archify:** Ejecutar `archify.mjs finalize`, reexportar SVG/PNG/JPG con `scripts/exportar-archify.mjs`, regenerar catálogo (`scripts/actualizar-catalogo-diagramas.mjs`) y validar con `scripts/verificar-diagramas.mjs`.
3. **E2E Playwright y cierre:** Actualizar `tests/interfaces-stitch.py`, levantar servicios Docker + backend + worker + `publico/` + `web/`, correr el E2E en Chrome real y revalidar `tsc`, `build`, `build:web`, `npm test` y `validacion.md`.
