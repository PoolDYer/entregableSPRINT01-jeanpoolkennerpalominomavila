# Contrato de pantallas — MIGRATED COPY of Plataforma SIFITUR Huamanga UI/UX (Stitch v2)

Referencia Stitch: `projects/682234370921757919` (`DESIGN_V2`, 13 pantallas).

| # | Pantalla en Stitch | ID de nodo | Dispositivo | Destino en la aplicación |
|---|---|---|---|---|
| 1 | Inicio Ciudadano - Consulta de Prestadores Turísticos | `0322df320f6448e2bc7122188a670520` | DESKTOP | `publico/app/page.js` (`/`) |
| 2 | Directorio Público - Consulta y Resultados Filtrados | `56cbfe3b01f34d0b8cf28d7610096cef` | DESKTOP | `publico/app/directorio/page.js` (`/directorio`) |
| 3 | Ficha Pública del Prestador - Verificación QR | `0e38ad76e50941dda6e39ea006972264` | DESKTOP | `publico/app/qr/[id]/page.js` (`/qr/:id`) |
| 4 | Acceso Institucional y Portal de Ingreso - SIFITUR Huamanga | `11432604168507757360` | DESKTOP | `web/` sin sesión (Login split-screen + recuperación) |
| 5 | Consola del Coordinador - Operativos y Rutas | `c097106d79b6411b8af639a9f7e037ee` | DESKTOP | `web/` rol `COORDINADOR`, vista `rutas` |
| 6 | Expedientes y Sanciones Administrativas - SIFITUR Huamanga | `8665109940921998940` | DESKTOP | `web/` rol `COORDINADOR`, vistas `actas` / `descargos` |
| 7 | Emisión de Credenciales y Códigos QR - SIFITUR Huamanga | `1499277246651567660` | DESKTOP | `web/` rol `COORDINADOR`, vista `padron` (Padrón y QR) |
| 8 | Portal del Prestador - Expediente y Subsanaciones | `ddeff1ac21034a9a9954c15f2cf36d9d` | DESKTOP | `web/` rol `PRESTADOR`, vista `padron` |
| 9 | Mis Rutas del Inspector - SIFITUR Huamanga | `9bac2c361802495889cfbda41f31a840` | MOBILE | `web/` rol `INSPECTOR`, vista `rutas` |
| 10 | Registro de Inspección en 4 Pasos - SIFITUR Huamanga | `76ac9aee1d0a4328b867adeecfd6f305` | MOBILE | `web/` rol `INSPECTOR`, vista `inspeccion` |
| 11 | Historial y Actas Digitales - SIFITUR Huamanga | `16439025413929569412` | MOBILE | `web/` rol `INSPECTOR`, vista `actas` |
| 12 | Soporte POLTUR y Protocolo de Campo - SIFITUR Huamanga | `7970832107329243043` | MOBILE | `web/` rol `INSPECTOR`, vista `poltur` |
| 13 | Administración de Usuarios, Roles y Bitácora de Auditoría - SIFITUR | `88a6383217cc45ddb0580dcf290c5eda` | DESKTOP | `web/` rol `ADMIN_TI`, vistas `usuarios` y `auditoria` |

## Contratos de datos preservados

- `publico/` consume exclusivamente `GET /api/v1/publico/directorio` y `GET /api/v1/publico/qr/:id` mediante SSR (`cache: 'no-store'`).
- `web/` consume `/api/v1/auth/*`, `/api/v1/operativos/*`, `/api/v1/rutas/mias`, `/api/v1/inspecciones/*`, `/api/v1/evidencias`, `/api/v1/subsanaciones/*`, `/api/v1/prestadores/*`, `/api/v1/usuarios/*`, `/api/v1/auditoria`, `/api/v1/indicadores/*`.
- Ninguna pantalla expone datos sensibles en rutas públicas ni habilita mutaciones no respaldadas por permisos de sesión.
