# Tareas — Rediseño integral de interfaces SIFITUR Huamanga (Stitch v2)

**Insumos** [spec.md](spec.md) · [plan.md](plan.md) · [data-model.md](data-model.md) · [contracts/pantallas.md](contracts/pantallas.md)

## Fase 1 — Preparación

- [X] T001 Verificar estructura de `publico/` y `web/` e incorporar tipografías `Plus Jakarta Sans`, `Instrument Sans` e íconos `Material Symbols Outlined` en `publico/app/layout.js` y `web/index.html`. FR-001.

## Fase 2 — Fundamentos (Sistema de Diseño SIFITUR Huamanga v2.0.0)

- [X] T002 [P] Definir variables de color (`#002622`, `#0A3D38`, `#0F2421`, `#7C5713`, `#B0853E`, `#FFDEAE`, `#FBF9F6`, `#DEDCD8`, `#0A5C4B`, `#BA1A1A`), escala tipográfica, radios y utilidades responsivas de `data-model.md` en `publico/app/estilos.css`. FR-001, FR-005.
- [X] T003 [P] Definir variables de color, escala tipográfica, barra lateral institucional, tarjetas elevadas, stepper, barra móvil inferior y estilos de tabla de `data-model.md` en `web/src/estilos.css`. FR-001, FR-005.

## Fase 3 — US1 · Portal ciudadano, directorio filtrado y verificación QR (P1)

**Meta**: Implementar las 3 pantallas públicas de `contracts/pantallas.md` en SSR sin requerir JavaScript.
**Prueba independiente**: Navegar `/` -> `/directorio` -> `/qr/:id` con JavaScript desactivado y verificar filtros, estado vacío y código inválido.

- [X] T004 [US1] Actualizar layout oscuro translúcido, barra de garantía DIRCETUR, pie institucional de 4 columnas y componentes compartidos (`Busqueda`, `TarjetaPrestador`) en `publico/app/layout.js` y `publico/app/directorio.js`. FR-001, FR-003.
- [X] T005 [P] [US1] Rediseñar la portada ciudadana (hero con tarjeta Zona Monumental, métricas de respaldo, 4 categorías, últimas autorizaciones y tarjetas de acceso institucional/prestador) en `publico/app/page.js`. FR-002, FR-003.
- [X] T006 [P] [US1] Rediseñar el directorio público filtrado (cabecera con migas de pan, barra de filtros, chips activos, tarjetas detalladas, estado vacío con ayuda/POLTUR y bloque de datos abiertos) en `publico/app/directorio/page.js`. FR-002, FR-003.
- [X] T007 [P] [US1] Rediseñar la ficha pública de verificación QR (cabecera criptográfica, acreditaciones regulatorias, transparencia Ley N° 29733, bloque de placa QR oficial, reporte ciudadano y estado de código inválido) en `publico/app/qr/[id]/page.js`. FR-002, FR-003.

## Fase 4 — US2 · Acceso institucional y portal de ingreso dual (P1)

**Meta**: Implementar la pantalla split-screen de acceso institucional y la estructura shell de la consola autenticada.
**Prueba independiente**: Alternar entre perfil `Personal DIRCETUR` y `Prestador Turístico`, iniciar sesión y verificar redirección por rol.

- [X] T008 [US2] Rediseñar la vista de acceso sin sesión (composición dividida con tarjetas informativas, selector dual Personal DIRCETUR / Prestador Turístico, recuperación y restablecimiento) y el marco de cabecera/navegación lateral en `web/src/main.jsx`. FR-001, FR-002, FR-004.

## Fase 5 — US3 · Consola del coordinador, sanciones PAS y emisión QR (P1)

**Meta**: Implementar las 3 pantallas del rol `COORDINADOR` (`Consola de Operativos`, `Expedientes y Sanciones`, `Emisión de Credenciales y Códigos QR`) conservando operaciones reales.
**Prueba independiente**: Crear un operativo, asignar una ruta, consultar expedientes/actas/subsanaciones y generar o revocar formalidad QR.

- [X] T009 [US3] Rediseñar `Coordinacion` (cabecera con ID operativo, barra de filtros, secuencia técnica en 4 pasos, 4 KPIs, padrón de visitas y esquema de sector geográfico) en `web/src/vistas.jsx`. FR-002, FR-004.
- [X] T010 [P] [US3] Crear el módulo visual de `Expedientes y Sanciones Administrativas` (métricas PAS, tabla de expedientes/actas, panel lateral de expediente seleccionado con hitos, evaluación de descargos, fijación de plazo, anulación y descarga de acta) en `web/src/vistas_extra.jsx` e integrarlo en `web/src/main.jsx`. FR-002, FR-004.
- [X] T011 [P] [US3] Crear el módulo visual de `Emisión de Credenciales y Códigos QR` (padrón de distintivos, vista previa de placa QR oficial generada con `qrcode`, acciones de emitir/revocar formalidad, documentos, riesgo y antecedentes) en `web/src/vistas_extra.jsx` e integrarlo en `web/src/main.jsx`. FR-002, FR-004.

## Fase 6 — US4 · Operación móvil del inspector, actas y soporte POLTUR (P1)

**Meta**: Implementar las 4 pantallas móviles del rol `INSPECTOR` con navegación inferior fija y sin desbordamiento a 390 px.
**Prueba independiente**: Recorrer `Mis Rutas` (Lista/Mapa GPS) -> `Inspección en 4 Pasos` -> `Historial y Actas Digitales` -> `Soporte POLTUR`.

- [X] T012 [US4] Rediseñar `MisRutas` y `InspeccionGuiada` (cabecera móvil esmeralda, tarjeta de progreso de turno, conmutador Lista/Mapa GPS, tarjetas de establecimientos, stepper móvil de 4 pasos, estados de evidencias SHA-256, firma manuscrita y acta preliminar) en `web/src/vistas.jsx`. FR-002, FR-004, FR-005.
- [X] T013 [P] [US4] Crear las vistas móviles `HistorialActas` (filtros Todas/Conformes/Observadas/No Habido conectados a `/inspecciones` y descarga PDF) y `SoportePoltur` (alerta de apoyo policial, canales verificados y protocolo ante obstrucción) más barra inferior fija del inspector en `web/src/vistas_extra.jsx` y `web/src/main.jsx`. FR-002, FR-005.

## Fase 7 — US5 · Portal del prestador y administración RBAC / bitácora (P1)

**Meta**: Implementar las pantallas `Portal del Prestador` y `Administración de Usuarios, Roles y Bitácora de Auditoría`.
**Prueba independiente**: Presentar un descargo con evidencias como prestador y gestionar usuarios/roles/bitácora como administrador TI.

- [X] T014 [P] [US5] Rediseñar `Expediente` (banner de establecimiento, tarjeta de expediente y plazo perentorio, pliego de observaciones con carga de evidencias y conservación ante reintentos, constancia de descargos previos y cronología) en `web/src/vistas.jsx`. FR-002, FR-004.
- [X] T015 [P] [US5] Rediseñar `Administracion` (4 KPIs de seguridad, pestañas Usuarios Activos / Matriz RBAC 5 roles / Bitácora Inmutable SHA-256 / Monitor Perimetral, filtros por rol y estado, modal/panel de registro y edición) en `web/src/vistas.jsx`. FR-002, FR-004.

## Fase final — Validación y Convergencia

- [X] T016 [P] Adaptar la vista `Indicadores` en `web/src/main.jsx` al nuevo sistema de diseño v2.0.0. FR-001, FR-004.
- [X] T017 Instalar dependencias si faltan (`npm ci` / `npm install`), ejecutar `npm run build`, `npm run build:web` y `npm test`, y registrar la validación en `specs/005-sistema-diseno-y-13-vistas-portales-web/validacion.md`. SC-001–SC-004.

## Dependencias y orden

- T001, T002 y T003 son prerrequisitos visuales para las fases 3 a 7.
- En `publico/` (T004–T007), T004 antecede a T005–T007.
- En `web/` (T008–T016), T008 define la estructura principal; T009–T015 pueden avanzar en paralelo por rol una vez definidos los estilos base en T003.
- T017 cierra el ciclo validando compilación y pruebas.
