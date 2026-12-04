# Especificación funcional — Verificación E2E en navegador real y validación de diagramas

**Rama** 007-verificacion-e2e-navegador-y-diagramas  
**Fecha** 2026-12-04  
**Estado** Aprobada para planificación  
**Solicitud** Completar la verificación integral pendiente mediante Spec Kit: resolver las dos discrepancias de validación en diagramas Archify (`node scripts/verificar-diagramas.mjs`) y actualizar/ejecutar la prueba E2E real en navegador Chrome sobre las 13 vistas v2 entre `publico/` y `web/` contra la API y servicios Docker activos.

## Escenarios de usuario y pruebas

### US1 — Validación íntegra del catálogo y recibos de diagramas Archify (P1)

Como responsable técnico de la entrega, quiero regenerar o refinalizar legítimamente los diagramas Archify desincronizados (`arquitectura-alto-nivel` y `arquitectura-monolitica-sifitur`) y sus exportaciones SVG/PNG/JPG para que `node scripts/verificar-diagramas.mjs` confirme conformidad total sin errores.

**Prueba independiente** Ejecutar `node scripts/verificar-diagramas.mjs` tras la regeneración y confirmar salida con `result: "ok"` (`0` errores en los 25 diagramas, 20 documentos, 174 reglas y 192 enlaces).

1. Dado un `candidate.json` vigente cuyos recibos `.finalize-summary.json` quedaron de una compilación previa, cuando se ejecuta Archify `finalize`, se reexportan las imágenes y se actualiza el catálogo, entonces los hashes SHA-256 de especificación y artefacto HTML coinciden con los gates en `pass`.
2. Dado el catálogo actualizado, cuando se ejecuta `node scripts/verificar-diagramas.mjs`, entonces todas las reglas estructurales y exportaciones publicadas reportan cero errores.

### US2 — Prueba E2E en navegador real de las 13 vistas del portal ciudadano y consola operativa (P1)

Como equipo de ingeniería y QA, queremos actualizar el recorrido automatizado en Playwright (`tests/interfaces-stitch.py`) para los textos, selectores y flujos vigentes de las 13 pantallas (`publico/` sin JavaScript obligatorio y `web/` con los cuatro roles institucionales) y ejecutarlo de principio a fin contra la API NestJS, PostgreSQL, Redis, RabbitMQ (+ worker), S3 y Mailpit reales.

**Prueba independiente** Levantar API, worker, `publico` (Next.js SSR) y `web` (Vite/SPA) contra Docker y ejecutar `py tests/interfaces-stitch.py`, verificando código de salida `0`, cero desbordamiento horizontal a `390 px` y `1440 px` y transiciones persistentes de extremo a extremo.

1. Dado un visitante sin JavaScript en `publico/` (`390 px`), cuando abre `/`, consulta por RUC/categoría/distrito en `/directorio`, abre `/qr/:id` vigente, prueba un código inválido (`/qr/inexistente`) y consulta un término sin coincidencias, entonces todas las respuestas SSR muestran el estado esperado sin desbordamiento horizontal y conservando la privacidad del padrón.
2. Dado el personal institucional en `web/`, cuando cada rol (`COORDINADOR`, `INSPECTOR`, `PRESTADOR`, `ADMIN_TI`) se autentica desde el portal dual y recorre todas sus vistas activas (Operativos y Rutas en 4 pasos, Credenciales QR, Expedientes y Sanciones PAS, Mis Rutas Lista/Mapa, Inspección Guiada en 4 pasos hasta `EMITIDA`, Historial de Actas, Soporte POLTUR, Mi Expediente y descargo, Usuarios RBAC y Bitácora de Auditoría), entonces cada mutación persiste en backend y cada vista cumple ancho móvil o escritorio sin desbordamiento horizontal.

### Casos límite

- Ausencia de coincidencias en `/directorio` y verificación QR inválida o revocada.
- Concurrencia de puertos locales en Docker (aislar o reutilizar puertos libres sin afectar otras instancias del host).
- Fallo de herramientas de diagrama o navegador Chrome headless: registrar error explícito sin ocultar fallos ni alterar hashes manualmente.

## Requisitos

### Requisitos funcionales

- **FR-001.** Refinalizar con `archify.mjs` los diagramas con recibo desincronizado (`arquitectura-alto-nivel` y `arquitectura-monolitica-sifitur`), reexportar `img/` (`svg`, `png`, `jpg`) mediante `scripts/exportar-archify.mjs` y actualizar `diagrams/verificacion-final.*` sin manipular recibos manualmente.
- **FR-002.** Garantizar que `node scripts/verificar-diagramas.mjs` finalice con código `0` (`errors: []`).
- **FR-003.** Actualizar `tests/interfaces-stitch.py` para cubrir los selectores reales y el flujo completo de las 13 vistas v2 de `publico/` (3 rutas SSR sin JS) y `web/` (10 vistas autenticadas según rol) preservando la comprobación `scrollWidth <= innerWidth` y enfoque por teclado.
- **FR-004.** Ejecutar `py tests/interfaces-stitch.py` contra una instancia local completa (Docker + API + worker + Next.js + Vite) verificando el recorrido real sin errores ni pruebas simuladas en E2E.
- **FR-005.** Documentar la convergencia y validar que `npm run build`, `npm run build:web`, `npm test` y `npx tsc --noEmit` sigan en verde tras los cambios finales.

### Entidades clave

- **Manifiesto y recibo de diagrama (`diagrams/archify-manifest.json`, `.finalize-summary.json`)**: Trazabilidad SHA-256 entre fuente `candidate.json`, visor HTML y exportaciones en `img/`.
- **Suite E2E de navegador (`tests/interfaces-stitch.py`)**: Automatización Playwright contra Chrome real conectando `publico/`, `web/`, API REST y worker.

## Criterios de éxito

- **SC-001.** `node scripts/verificar-diagramas.mjs` finaliza con código `0` y `0` errores en los 25 diagramas, 20 documentos, 174 reglas y 192 enlaces.
- **SC-002.** `py tests/interfaces-stitch.py` completa sin errores el recorrido real de las 13 vistas (`3` públicas SSR sin JS y `10` de consola operativa en `390 px` y `1440 px`) contra backend y Docker reales.
- **SC-003.** `npx tsc --noEmit`, `npm run build`, `npm run build:web` y `npm test` (más `JEST_INTEGRACION=1`) aprueban después de la última edición del repositorio.

## Supuestos

- Las herramientas de diagramas (`$env:TEMP/sifitur-diagram-tools/archify/archify/bin/archify.mjs` y Playwright) y Google Chrome / Edge están disponibles en la máquina local, tal como exige `diagrams/README.md`.
- La prueba E2E utiliza exclusivamente URLs locales (`127.0.0.1` / `localhost`) y credenciales de laboratorio efímeras.
