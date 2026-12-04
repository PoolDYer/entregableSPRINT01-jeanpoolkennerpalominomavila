# Investigación técnica — Verificación E2E en navegador real y validación de diagramas

## 1. Desincronización en `node scripts/verificar-diagramas.mjs`

- **Hallazgo:** `scripts/verificar-diagramas.mjs` reporta exactamente 2 errores en la validación de recibos Archify:
  - `arquitectura-alto-nivel: fuente y HTML coinciden con validación y browser-check`
  - `arquitectura-monolitica-sifitur: fuente y HTML coinciden con validación y browser-check`
- **Causa raíz verificada:** Los recibos `.finalize-summary.json` dentro de `.archify/sifitur-20261106-082100/arquitectura-alto-nivel/` y `.archify/sifitur-20261106-082100/arquitectura-monolitica-sifitur/` contienen `specification.sha256` anteriores (`d61458...`, `f73243...`/`c8d53e...`), mientras que `candidate.json` vigente tiene hashes posteriores (`546844...` y `9eb7d1...`).
- **Decisión:** Utilizar el flujo oficial documentado en `scripts/regenerar-diagramas.ps1` ejecutando `archify.mjs finalize` con `--repo-root . --quality showcase` para esos dos diagramas (o actualizar su salida y recibos sin tocar reglas de verificación), luego `node scripts/exportar-archify.mjs --slug <slug>`, `node scripts/actualizar-catalogo-diagramas.mjs` y validar con `node scripts/verificar-diagramas.mjs` hasta obtener `errors: []` (`exit code 0`).

## 2. Actualización de `tests/interfaces-stitch.py` para las 13 vistas v2

- **Hallazgo:** Playwright para Python (`playwright.sync_api`) y Google Chrome están disponibles localmente. Sin embargo, `tests/interfaces-stitch.py` conserva textos de la versión v1 de las vistas:
  - En `publico/`, busca `get_by_role("heading", level=1)` con `"Consulta prestadores"` y texto exacto `"Formalidad vigente"` en lugar de los encabezados/insignias actuales del diseño v2.
  - En `web/`, solo recorría 5 de las 10 vistas internas (`Coordinación`, `Mis rutas`, `Inspección`, `Expediente`, `Administración`) y usa etiquetas v1 (`"Fotografía"` vs `"Fotografía del establecimiento (JPG/PNG)"` o labels actuales) y no cubre las nuevas vistas (`Expedientes y Sanciones`, `Credenciales QR`, `Historial y Actas`, `Soporte POLTUR`).
- **Decisión:** Actualizar `tests/interfaces-stitch.py` manteniendo la misma estructura de verificación real contra servidor (`http://127.0.0.1`), pruebas de `390 px` / `1440 px` sin desbordamiento (`scrollWidth <= innerWidth`), navegación por teclado (`Ir al contenido`), portal público con `java_script_enabled=False`, flujo completo multi-rol en Chrome real (Coordinador + Inspector + Worker -> `EMITIDA` -> Prestador + Admin TI) y cobertura de las 13 vistas actuales.
- **Aislamiento Docker:** Si los puertos predeterminados (`55433`, etc.) están ocupados por otra instancia externa en el host, levantar un stack Compose efímero con puertos libres locales (e.g. `15433`, `16380`, `25672`, `14566`, `11025`/`18025`) para API, worker, Vite (`web/`) y Next (`publico/`), desmontándolo al terminar.
