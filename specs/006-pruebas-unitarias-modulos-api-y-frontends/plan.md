# Plan de implementación — Suite integral de pruebas unitarias reales

**Fecha** 2026-12-04 · **Especificación** [spec.md](spec.md)

## Resumen

Completar la cobertura de pruebas unitarias reales en todos los módulos del backend (`identidad`, `padron`, `consulta`, `subsanaciones`, `indicadores`, `riesgo`, `auditoria`, `inspecciones`) y construir suites unitarias reales de componentes y flujos para ambos frontends (`publico/` y `web/`), integradas en `npm test` y compatibles con el pipeline de CI.

## Contexto técnico

- **Lenguaje y versiones**: TypeScript 5.9, Node.js >= 20, React 19.1, Next.js 15.5, Jest 29.7 + `ts-jest`.
- **Dependencias de prueba**: `jest-environment-jsdom`, `@testing-library/react`, `@types/react`, `@types/react-dom`.
- **Persistencia e integraciones**: Se sustituyen los puertos de BD/Redis/S3/SMTP/HTTP con dobles deterministas y servidores HTTP locales reales cuando corresponde (p. ej. `exportarExcel`, `exportarPdf`, `QRCode`, `crypto.subtle`).
- **Pruebas y despliegue**: `npm test`, `npm run test:cov`, `npm run build`, `npm run build:web`.

## Comprobación constitucional

| Principio | Evidencia o acción |
|---|---|
| I. Especificar antes de implementar | `spec.md`, `checklists/requirements.md`, `plan.md`, `research.md` y `tasks.md` generados antes de editar código o pruebas. |
| II. Monolito modular con dependencias hacia el dominio | Las pruebas ejercitan los puertos e interfaces sin acoplar el dominio a infraestructura. |
| III. Autorización, privacidad y auditoría | Pruebas dedicadas validan `Autorizacion`, RBAC por rol, titularidad en `Padron`/`Subsanaciones`, reversión/registro en `Auditoria` y omisión de RUC en `publico/`. |
| IV. Integridad y continuidad de los datos | Pruebas reales sobre SHA-256 en `ProcesarActaCasoUso`, degradación `SIN_REDIS` en `CachePublica` y conservación de archivos ante reintentos en `Expediente`. |
| V. Evidencia de calidad reproducible | Ejecución íntegra de `npm test` y `npm run test:cov`, compilación de los tres paquetes y registro en `validacion.md`. |

## Estructura del proyecto

### Documentos de la funcionalidad

- [spec.md](spec.md)
- [checklists/requirements.md](checklists/requirements.md)
- [research.md](research.md)
- [tasks.md](tasks.md)

### Código fuente y pruebas a crear/modificar

- `package.json`, `package-lock.json`, `tests/__mocks__/styleMock.js`
- `web/src/App.jsx`, `web/src/main.jsx`
- `tests/identidad.spec.ts`
- `tests/padron-y-consulta.spec.ts`
- `tests/operacion-y-reportes.spec.ts`
- `tests/frontend-publico.spec.ts`
- `tests/frontend-web.spec.ts`

## Fases

1. **Preparación y entorno DOM/JSX**: Instalar dependencias DOM de prueba y configurar `jest` en `package.json` + extraer `web/src/App.jsx`.
2. **Pruebas unitarias reales de Backend**: `tests/identidad.spec.ts`, `tests/padron-y-consulta.spec.ts`, `tests/operacion-y-reportes.spec.ts`.
3. **Pruebas unitarias reales de Frontend**: `tests/frontend-publico.spec.ts`, `tests/frontend-web.spec.ts`.
4. **Validación y convergencia**: `npm run build`, `npm run build:web`, `npm test`, `npm run test:cov` y actualización de `tasks.md` y `validacion.md`.

## Excepciones y complejidad

Ninguna excepción constitucional. La extracción de `App.jsx` no modifica rutas, estilos ni comportamiento de `web/`.
