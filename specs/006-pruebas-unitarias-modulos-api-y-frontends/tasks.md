# Tareas — Suite integral de pruebas unitarias reales

**Insumos** [spec.md](spec.md) · [plan.md](plan.md) · [research.md](research.md)

## Fase 1 — Preparación y Entorno DOM/JSX

- [X] T001 Instalar `jest-environment-jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@types/react` y `@types/react-dom` actualizando `package.json` y `package-lock.json`. FR-002, FR-004.
- [X] T002 Configurar soporte JSX/CSS/Next mocks para Jest en `package.json`, `tsconfig.test.json`, `tests/types.d.ts` y `tests/__mocks__/styleMock.js`. FR-002, FR-004.
- [X] T003 Extraer el componente raíz `App` a `web/src/App.jsx` dejando el bootstrap Vite en `web/src/main.jsx`. FR-002.

## Fase 2 — US1 · Identidad, Padrón y Consulta Pública (P1)

**Meta**: Validar reglas de seguridad, sesiones, RBAC, padrón y consulta pública tolerante a fallos.
**Prueba independiente**: Ejecutar `npx jest tests/identidad.spec.ts tests/padron-y-consulta.spec.ts`.

- [X] T004 [P] [US1] Crear pruebas unitarias reales de `Autorizacion` (`seguridad.ts`) e `Identidad` (`identidad.ts`) en `tests/identidad.spec.ts`. FR-001, FR-003.
- [X] T005 [P] [US1] Crear pruebas unitarias reales de `Padron`, `ConsultaPublica` y `CachePublica` en `tests/padron-y-consulta.spec.ts`. FR-001, FR-003.

## Fase 3 — US2 · Procesamiento de Actas, Subsanaciones, Riesgo, Indicadores y Auditoría (P1)

**Meta**: Validar integridad criptográfica, flujos sancionadores/subsanaciones, exportación binaria y políticas de riesgo.
**Prueba independiente**: Ejecutar `npx jest tests/operacion-y-reportes.spec.ts`.

- [X] T006 [US2] Crear pruebas unitarias reales de `ProcesarActaCasoUso`, `Subsanaciones`, `Indicadores`, `exportarExcel`/`exportarPdf`, `EvaluarRiesgo`/`politicaConfigurada` y `Auditoria` en `tests/operacion-y-reportes.spec.ts`. FR-001, FR-003.

## Fase 4 — US3 · Portal Público SSR sin JavaScript (P1)

**Meta**: Validar formularios, filtros, tarjetas sin fuga de datos, estado vacío, indisponibilidad y verificación QR.
**Prueba independiente**: Ejecutar `npx jest tests/frontend-publico.spec.tsx`.

- [X] T007 [P] [US3] Crear pruebas unitarias reales de `Layout`, `Busqueda`, `TarjetaPrestador`, `Inicio`, `Directorio`, `Verificar` y `GET /verificar` en `tests/frontend-publico.spec.tsx`. FR-002, FR-003.

## Fase 5 — US4 · Consola Web React (P1)

**Meta**: Validar acceso dual, flujos de coordinación, inspector en 4 pasos, historial/POLTUR, credenciales QR, prestador y administración RBAC.
**Prueba independiente**: Ejecutar `npx jest tests/frontend-web.spec.tsx`.

- [X] T008 [US4] Crear pruebas unitarias reales con eventos DOM sobre `App`, `Coordinacion`, `ExpedientesSanciones`, `CredencialesQR`, `MisRutas`, `InspeccionGuiada`, `HistorialActas`, `SoportePoltur`, `Expediente` y `Administracion` en `tests/frontend-web.spec.tsx`. FR-002, FR-003.

## Fase final — Validación y Convergencia

- [X] T009 Ejecutar `npm run build`, `npm run build:web`, `npm test` y `npm run test:cov` y documentar resultados en `specs/006-pruebas-unitarias-modulos-api-y-frontends/validacion.md`. SC-001–SC-003.
