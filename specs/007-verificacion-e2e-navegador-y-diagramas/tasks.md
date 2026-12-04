# Tareas — Verificación E2E en navegador real y validación de diagramas

**Insumos** [spec.md](spec.md) · [plan.md](plan.md) · [research.md](research.md)

## Fase 1 — Preparación

- [X] T001 Confirmar herramientas locales (`archify.mjs`, `playwright`, `chrome`, `docker`) e inspeccionar opciones de `archify.mjs finalize`.

## Fase 2 — US1 · Validación de diagramas Archify (P1) — Bloqueada por entorno Git

- [ ] T002 [US1] Ejecutar `archify.mjs finalize` sobre `arquitectura-alto-nivel` y `arquitectura-monolitica-sifitur` dejando recibos SHA-256 vigentes (`pass`) y HTML actualizado. *(Bloqueada: la carpeta descomprimida carece de `.git` y existe `C:/Users/tranp_3bhil36/Desktop/.git` en el directorio padre, por lo que `archify.mjs finalize` rechaza `--repo-root .` con `repository-evidence/root-not-top-level`)* FR-001.
- [ ] T003 [US1] Ejecutar `node scripts/exportar-archify.mjs --slug <slug>` para ambos diagramas, `node scripts/actualizar-catalogo-diagramas.mjs` y comprobar `node scripts/verificar-diagramas.mjs` con `0` errores (`exit code 0`). *(Depende de T002)* FR-001, FR-002, SC-001.

## Fase 3 — US2 · Prueba E2E en Chrome sobre las 13 vistas v2 (P1)

- [X] T004 [US2] Revisar selectores reales en `publico/app/` y `web/src/`, corregir el desbordamiento horizontal móvil de `.icono-ms` / grids en `publico/app/estilos.css` y `web/src/estilos.css`, y actualizar `tests/interfaces-stitch.py` para cubrir las 13 vistas (`3` SSR sin JS en `publico/` y `10` en `web/`). FR-003.
- [X] T005 [US2] Levantar stack Docker aislado + API + worker + `publico` (`next start`) + `web` (`vite`) y ejecutar `py tests/interfaces-stitch.py` (`E2E_EXIT=0`, `Trece vistas verificadas de extremo a extremo en Chrome contra API, worker y Docker reales.`). FR-004, SC-002.

## Fase final — Validación y cierre

- [X] T006 Desmontar el stack temporal de prueba y ejecutar `npx tsc --noEmit`, `npx tsc -p tsconfig.test.json --noEmit`, `npm run build`, `npm run build:web` y `npm test` verificando cero regresiones. FR-005, SC-003.
- [X] T007 Registrar toda la evidencia real en `specs/007-verificacion-e2e-navegador-y-diagramas/validacion.md`. FR-005, SC-001–SC-003.
