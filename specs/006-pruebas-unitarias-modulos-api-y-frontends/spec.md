# Especificación funcional — Suite integral de pruebas unitarias reales (Backend y Frontend)

**Rama** 006-pruebas-unitarias-modulos-api-y-frontends  
**Fecha** 2026-12-04  
**Estado** Aprobada para planificación  
**Solicitud** Realizar todas las pruebas unitarias usando Spec Kit, garantizando pruebas reales en todos los módulos y vistas frontend, sin aserciones superficiales tipo smoke test.

## Escenarios de usuario y pruebas

### US1 — Cobertura unitaria real de identidad, autorización, padrón y consulta pública (P1)

Como equipo de ingeniería, queremos pruebas unitarias reales sobre autenticación, rotación de sesiones, guardas RBAC, reglas del padrón, cálculo de consulta pública y tolerancia a fallos de caché, para detectar regresiones de seguridad y negocio sin depender de Docker.

**Prueba independiente** Ejecutar las pruebas unitarias de identidad, padrón y consulta en entorno aislado validando casos exitosos, rechazos de autorización, conflictos y fallos simulados de dependencias externas.

1. Dado un guardia de autorización con rutas públicas y protegidas, cuando recibe solicitudes sin token, con token inválido, sesión revocada por revisión o rol no permitido, entonces rechaza con la excepción esperada y solo permite el paso cuando la cuenta activa y rol coinciden.
2. Dado el servicio de identidad, cuando ejecuta login, rotación de refresh, recuperación con fallo de correo, restablecimiento de un uso, alta y edición de cuentas, entonces aplica validaciones, hashes SHA-256/bcrypt, transacciones y registro en auditoría.
3. Dado el padrón y la consulta pública, cuando se guardan locales, se evalúa formalidad con tres documentos vigentes, se revisan vigencias o falla la caché de distribución, entonces se aplican las restricciones de titularidad, conflictos y degradación segura.

### US2 — Cobertura unitaria real de procesamiento de actas, subsanaciones, riesgo, indicadores y auditoría (P1)

Como equipo de ingeniería, queremos pruebas unitarias reales del procesamiento de actas PDF, envío y evaluación de subsanaciones, exportación de indicadores, política de riesgo y bitácora de auditoría.

**Prueba independiente** Ejecutar pruebas unitarias que verifiquen generación binaria real de reportes XLSX/PDF, integridad SHA-256 en el procesamiento de actas, reglas de plazos en subsanaciones y validación estricta de políticas de riesgo.

1. Dado un caso de uso de procesamiento de actas, cuando procesa una emisión con firma íntegra frente a una firma alterada, entonces genera el PDF, lo almacena con su hash y bloquea la emisión si la firma fue alterada.
2. Dado el servicio de subsanaciones, cuando un prestador intenta presentar un descargo sin plazo abierto, duplicado o fuera de titularidad, entonces rechaza la operación y conserva la auditoría en envíos y evaluaciones válidas.
3. Dado el módulo de indicadores y riesgo, cuando se consultan métricas, se exportan archivos reales XLSX/PDF o se analiza una política de riesgo configurada, entonces produce archivos válidos, calcula coberturas reales y rechaza periodos o políticas mal formadas.

### US3 — Pruebas unitarias reales de componentes e interacción en el Portal Público (P1)

Como equipo de ingeniería, queremos pruebas unitarias reales sobre las vistas del portal ciudadano para verificar formularios sin JavaScript, renderizado de tarjetas sin exposición de datos restringidos, filtros activos, estado vacío y verificación QR válida/inválida.

**Prueba independiente** Renderizar los componentes y páginas del portal público con datos controlados y respuestas simuladas de API verificando salida HTML, accesibilidad de formularios, enlaces de verificación y manejo de errores 404/503.

1. Dado el inicio y el directorio público, cuando se renderizan con categorías, filtros activos, resultados vigentes, sin coincidencias o indisponibilidad, entonces muestran los controles esperados, los chips de filtro y ocultan datos restringidos como el RUC en tarjetas públicas.
2. Dado el verificador QR y su ruta de redirección, cuando recibe un identificador vigente, inválido o una indisponibilidad del servicio, entonces renderiza la acreditación oficial, el aviso de no acreditación o el estado de error temporal respectivamente.

### US4 — Pruebas unitarias reales de flujos e interacción en la Consola Web (P1)

Como equipo de ingeniería, queremos pruebas unitarias reales sobre las vistas React de la consola (acceso dual, coordinación, inspector móvil en 4 pasos, historial/POLTUR, credenciales QR, expediente del prestador y administración RBAC) con eventos reales de usuario.

**Prueba independiente** Montar cada vista en DOM simulado, disparar interacciones reales (cambio de pestañas, filtros, formularios, validaciones, envío de evidencias con SHA-256, cálculo de QR y transiciones de estado) y comprobar las llamadas al cliente y cambios observables en pantalla.

1. Dado el acceso institucional y las vistas de administración/coordinación/credenciales QR, cuando el usuario alterna perfiles, crea operativos, asigna rutas, evalúa descargos, publica/revoca QR o filtra usuarios y bitácora, entonces se disparan las peticiones exactas y se actualiza la interfaz con retroalimentación real.
2. Dado el flujo móvil del inspector y el portal del prestador, cuando se recorren los cuatro pasos de inspección (incluyendo firma y fotografía), los filtros de historial, soporte POLTUR o el envío de subsanaciones, entonces el estado avanza correctamente, conserva archivos tras errores y refleja las confirmaciones.

### Casos límite

- Excepciones de validación de entrada, estados HTTP 401/403/404/409/503, archivos alterados y timeouts.
- Cambios de rol en tiempo de ejecución (permisos diferenciados entre `COORDINADOR` y `ADMIN_TI` en padrón/QR).
- Envío de formularios vacíos o con datos inválidos y reintento preservando archivos ya subidos.

## Requisitos

### Requisitos funcionales

- **FR-001.** Incorporar pruebas unitarias reales para todos los módulos de dominio/aplicación del backend no cubiertos aún (`identidad`, `padron`, `consulta`, `subsanaciones`, `indicadores`, `riesgo`, `auditoria`, `inspecciones`).
- **FR-002.** Incorporar pruebas unitarias reales de componentes, renderizado SSR y flujos interactivos para ambos paquetes frontend (`publico/` y `web/`).
- **FR-003.** Prohibir pruebas meramente triviales ("renderiza sin lanzar error"); toda prueba debe validar lógica de negocio, contratos de entrada/salida, manejo de errores o transiciones de estado provocadas por interacciones reales.
- **FR-004.** Mantener compatibilidad total con la ejecución continua (`npm test` y `npm run test:cov` sin requerir contenedores activos para las pruebas unitarias).

### Entidades clave

- **Suite unitaria de backend**: Pruebas aisladas de casos de uso, servicios, guardas, exportadores y adaptadores.
- **Suite unitaria de frontend**: Pruebas DOM y SSR de vistas públicas y privadas con simulación controlada del transporte HTTP.

## Criterios de éxito

- **SC-001.** El 100% de los módulos de aplicación del backend y los dos frontends cuentan con pruebas unitarias reales ejecutables con `npm test`.
- **SC-002.** Toda la suite unitaria se ejecuta y aprueba sin omitir pruebas unitarias (solo la suite de integración con infraestructura externa permanece condicionada a `JEST_INTEGRACION=1`).
- **SC-003.** La compilación de backend y ambos frontends continúa pasando sin errores tras el ajuste necesario para testabilidad.

## Supuestos

- Las pruebas unitarias de frontend utilizan un entorno DOM simulado en Node y reemplazan el transporte de red mediante puertos/mocks controlados, sin sustituir las pruebas E2E con Playwright cuando se levanta la infraestructura completa.
