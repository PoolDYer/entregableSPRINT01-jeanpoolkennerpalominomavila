# Especificación funcional — SIFITUR Huamanga

**Fecha** 2026-12-03 · **Alcance** Primera versión funcional, Sprint 02  
**Base de diseño** [Requisitos](../../docs/01-analisis-de-sistema/03-requisitos-funcionales.md), [historias](../../docs/01-analisis-de-sistema/02-historias-del-usuario.md), [escenarios de calidad](../../docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md)

## Escenarios de usuario y aceptación

### US1 — Identidad institucional (P1)

Un usuario de una cuenta activa inicia una sesión renovable. Administración TI crea
cuentas, asigna roles y desactiva accesos. Cada rol usa solo sus operaciones
autorizadas. Si cambian el rol o estado, las credenciales previas dejan de dar acceso.
Al solicitar recuperación, la respuesta es uniforme. Solo un enlace vigente y de un
uso cambia la clave y revoca las sesiones anteriores.

### US2 — Padrón y vigencias (P1)

Coordinación registra y actualiza establecimientos con un mismo RUC sin confundir
locales distintos. Los cambios conservan historial. Un error de consulta externa
deja la verificación pendiente. Coordinación publica formalidad tras verificar la
documentación; los prestadores consultan su expediente. La revisión diaria avisa
a Coordinación cuando falten de 0 a 29 días calendario. Repetirla no duplica el aviso
por documento, fecha de vencimiento y destinatario. Desde el día siguiente al
vencimiento el documento aparece vencido.

### US3 — Riesgo y operativos (P1)

Coordinación usa hechos de riesgo verificables y, si existe una política autorizada
y versionada y los datos están completos, obtiene nivel y desglose. Toda evaluación incluye la fecha y hora de evaluación. Con datos
insuficientes o sin política aprobada se indica que requiere revisión. Coordinación
programa un operativo con fechas y polígono y asigna una ruta a un inspector activo.
Un inspector consulta solo sus rutas. Una modificación sobre una versión antigua
recibe un conflicto.

### US4 — Fiscalización y acta (P1)

Un inspector asignado guarda un borrador duradero y vuelve a encontrarlo al entrar.
La confirmación requiere fotografía y firma vinculadas con integridad comprobada.
La misma operación y contenido devuelven la misma inspección. Reutilizar el
identificador con otro contenido devuelve 409. Un archivo inválido se rechaza con
422. El acuse llega después de guardar inspección, auditoría y trabajo de emisión.
El acta PDF conserva su hash y se tramita la entrega por correo. Un fallo de envío
conserva la emisión. La anulación requiere autorización, motivo y auditoría.

### US5 — Subsanaciones (P2)

El titular autorizado adjunta pruebas y presenta el descargo en su expediente.
Coordinación registra el instante límite para el acta emitida según la regla institucional aplicable. Una entrega recibida hasta ese instante, inclusive, es oportuna. Una entrega posterior se registra como tardía. Coordinación evalúa con motivo y
registra decisión, fecha y responsable. Un tercero carece de acceso.

### US6 — Consulta ciudadana (P1)

Un ciudadano consulta directorio y QR sin autenticación. Las fichas autorizadas
muestran establecimiento, ubicación, estado y fecha de actualización de la ficha, excluyendo contactos
personales, actas y evidencias. Un QR inexistente o un registro sin formalidad
vigente quedan fuera del directorio y devuelven 404 en la consulta QR sin exponer una ficha. La revocación debe reflejarse aunque la caché esté caliente;
la caída de caché permite recurrir a la fuente primaria.

### US7 — Indicadores y auditoría (P2)

Coordinación consulta cobertura e informalidad por periodo y distrito, visualiza
calor geográfico y descarga Excel, PDF y GeoJSON. Administración TI consulta una
bitácora con actor, acción, origen, correlación y hora. Alterar o borrar la bitácora
se rechaza. Si la auditoría falla dentro de una mutación crítica, esta se revierte.

## Requisitos funcionales

| ID | Regla verificable | Trazabilidad |
|---|---|---|
| FR-001 | Iniciar y renovar sesiones de cuentas activas. Proteger las operaciones privadas. | RF01, US1 |
| FR-002 | Administrar cuentas y roles, revocar credenciales y auditar cambios. | RF02, US1 |
| FR-003 | Registrar cambios sensibles en bitácora inmutable con actor, origen, hora y correlación. | RF04, US4, US7 |
| FR-004 | Dar de alta, actualizar y consultar el padrón con historial, formalidad y verificación externa pendiente ante fallo. | RF05, US2 |
| FR-005 | Revisar diariamente vigencias y generar avisos idempotentes. | RF06, US2 |
| FR-006 | Evaluar riesgo solo con política versionada autorizada y datos suficientes, y mostrar hechos y revisión pendiente en otros casos. Devolver siempre la fecha de evaluación. | RF07, US3 |
| FR-007 | Programar operativos y asignar rutas con control de versión. | RF08, US3 |
| FR-008 | Guardar borrador y confirmar inspección una sola vez por operación y contenido. | RF09, US4 |
| FR-009 | Validar, custodiar y comprobar integridad del original fotográfico y sus metadatos. | RF10, US4 |
| FR-010 | Emitir PDF verificable con firma digitalizada y tramitar notificación recuperable. | RF11, US4 |
| FR-011 | Gestionar plazo, pruebas, titularidad, presentación tardía y evaluación de descargo. | RF12, US5 |
| FR-012 | Publicar directorio y QR abiertos con formalidad vigente y campos autorizados. | RF13, US6 |
| FR-013 | Mostrar mapa de calor y métricas filtradas, y exportar XLSX, PDF y GeoJSON. | RF14, US7 |
| FR-014 | Restablecer contraseña por enlace temporal de un uso e invalidar sesiones anteriores. | RF15, US1 |

### Entidades clave

Cuenta, sesión, prestador, documento, aviso, operativo, ruta, inspección, evidencia,
acta, subsanación, auditoría y trabajo persistente.

## Criterios de éxito y entrega

- **SC-001 · EQ-01, EQ-03.** Registrar con datos sintéticos una medición a 1 200 rpm
  durante 30 minutos de medición, después de 5 minutos de calentamiento, con 95 % de lecturas QR y 5 % de escrituras de metadatos, más una prueba
  de estrés progresiva hasta 2 000 usuarios virtuales. Informar P95 público <200 ms,
  transaccional <250 ms, error técnico <1 % y cero iteraciones perdidas como
  umbrales nominales. Para el estrés, llegar a 2 000 usuarios virtuales y
  registrar P95 y error técnico <1 % sin aplicar los umbrales de latencia nominales.
- **SC-002 · EQ-02, EQ-04.** Ejecutar recuperación local y verificar que los objetos
  restaurados conservan hash y enlace. Registrar límites de disponibilidad anual,
  festividades y redundancia de producción.
- **SC-003 · EQ-05, EQ-07, EQ-10.** Ejecutar casos positivos y negativos de rol y
  expediente, una entrada de auditoría por confirmación de inspección y por mutación de cuenta, reversión ante fallo de la bitácora, rechazo de alteración, revocación sin datos
  obsoletos y caída de caché.
- **SC-004 · EQ-08, EQ-09, EQ-11.** Medir uso de recursos, analizar costos, probar
  sustitución de un adaptador y verificar el estado explícito ante fallo externo.
- **SC-005 · Entrega.** Publicar una versión web funcional, contrato OpenAPI,
  código modular, pruebas Jest, cobertura, CI y evidencias trazables de calidad.

## Aclaraciones registradas

- Solo las reglas de negocio con fuente institucional se presentan como oficiales.
  Una política sintética podrá usarse en pruebas con una etiqueta de simulación.
- La fecha operativa de vigencias y plazos se interpreta en America/Lima.
- Las integraciones se prueban con adaptadores confinados a desarrollo y escenarios
  de indisponibilidad. Si faltan credenciales o infraestructura institucional,
  los resultados asociados se registran sin presentarlos como validación productiva.
- Una firma manuscrita digitalizada no equivale a un certificado de firma digital.
