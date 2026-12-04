# Especificación funcional — Rediseño integral de interfaces SIFITUR Huamanga (Stitch v2)

**Rama** 005-sistema-diseno-y-13-vistas-portales-web  
**Fecha** 2026-12-04  
**Estado** Aprobada para planificación  
**Solicitud** Implementar las 13 interfaces y el sistema de diseño del proyecto Stitch "MIGRATED COPY of Plataforma SIFITUR Huamanga UI/UX" en los portales frontend ajustando el diseño visual y funcional mediante Spec Kit.

## Escenarios de usuario y pruebas

### US1 — Portal ciudadano, directorio filtrado y verificación QR (P1)

Como visitante o turista, quiero consultar prestadores autorizados en una portada institucional de alto contraste, explorar resultados filtrados en el directorio y verificar la autenticidad de un código QR incluso sin scripts en el navegador.

**Prueba independiente** Acceder sin autenticación ni scripts habilitados al inicio ciudadano, filtrar por nombre, RUC, tipo de servicio o distrito, abrir el directorio y validar una ficha QR vigente y un código inválido.

1. Dado un visitante en el inicio ciudadano, cuando visualiza la portada, entonces encuentra la cabecera institucional fija oscura, la barra de garantía, el buscador con filtros de servicio y distrito, la tarjeta de zona monumental, indicadores de respaldo del padrón, las cuatro categorías oficiales, autorizaciones recientes y accesos a verificación QR, portal del prestador y consola institucional.
2. Dado un término o filtro válido en el directorio público, cuando se consultan prestadores vigentes, entonces se muestran tarjetas detalladas con insignias de vigencia, clasificación, ubicación, acciones para ver mapa y abrir la ficha completa, además de un estado controlado sin coincidencias con opciones de recuperación y soporte POLTUR.
3. Dado un código QR vigente o inválido, cuando se consulta su ficha pública, entonces la ficha muestra las acreditaciones regulatorias, transparencia de datos públicos y código verificable, o la advertencia de código no verificable junto con el canal POLTUR y la opción de reporte ciudadano.

### US2 — Acceso institucional y portal de ingreso dual (P1)

Como funcionario de DIRCETUR o prestador turístico, quiero ingresar desde una pantalla de acceso unificada que distinga mi perfil de ingreso, muestre las garantías de trazabilidad y me permita recuperar mi acceso o navegar a mi entorno de trabajo.

**Prueba independiente** Abrir la consola sin sesión iniciada, alternar entre el ingreso de Personal DIRCETUR y Prestador Turístico, autenticarse con credenciales válidas y comprobar la redirección automática al módulo correspondiente según el rol.

1. Dado un usuario no autenticado, cuando accede al portal de ingreso, entonces visualiza la composición dividida con la identidad institucional, tarjetas informativas de autenticación, selector de perfil (Personal DIRCETUR / Prestador Turístico) y formulario de ingreso o recuperación de acceso.
2. Dado un inicio de sesión válido, cuando se confirma la identidad, entonces se habilita el entorno correspondiente al rol (Administración TI, Coordinación, Inspección o Prestador) con el encabezado y navegación lateral propios de su perfil.

### US3 — Consola del coordinador, sanciones PAS y emisión de credenciales QR (P1)

Como coordinador de fiscalización, quiero gestionar operativos y rutas con seguimiento de avance, revisar expedientes sancionadores y subsanaciones, y emitir o verificar distintivos QR de prestadores desde una consola unificada.

**Prueba independiente** Iniciar sesión como coordinador, crear un operativo y asignar una ruta a un inspector, navegar a la vista de expedientes/descargos para evaluar un descargo o fijar plazo, y abrir la vista de credenciales QR para generar o consultar un distintivo oficial.

1. Dado un coordinador autenticado, cuando abre Operativos y Rutas, entonces ve el resumen del operativo activo, los filtros de búsqueda, la secuencia técnica en cuatro etapas (Programar, Delimitar sector, Asignar inspector, Publicar ruta), tarjetas de métricas, padrón de visitas y esquema geográfico del sector.
2. Dado el módulo de Expedientes y Sanciones Administrativas, cuando el coordinador consulta inspecciones, plazos y subsanaciones, entonces visualiza métricas del procedimiento, la tabla de expedientes instructivos, el detalle del expediente seleccionado con sus hitos y las acciones autorizadas (fijar plazo, anular acta, evaluar descargo, descargar acta).
3. Dado el módulo de Emisión de Credenciales y Códigos QR, cuando consulta el padrón de establecimientos, entonces puede emitir o revocar formalidad y visualizar la placa distintiva oficial con su código QR verificable y enlace público.

### US4 — Operación móvil del inspector en campo, actas y soporte POLTUR (P1)

Como inspector de campo en dispositivo móvil, quiero revisar mis rutas asignadas, ejecutar el registro de inspección en cuatro pasos, consultar el historial de actas digitales y acceder al protocolo de soporte POLTUR desde una barra inferior móvil.

**Prueba independiente** Iniciar sesión como inspector en viewport móvil de 390 px, alternar entre la lista de visitas y el recorrido georreferenciado, completar los cuatro pasos de una inspección con evidencias y firma, y consultar las vistas de Historial/Actas y Soporte POLTUR.

1. Dado un inspector con rutas asignadas, cuando abre Mis Rutas, entonces visualiza la cabecera móvil con progreso del turno, resumen de visitas (concluidas, en curso, pendientes), conmutador Lista/Mapa GPS, tarjetas de establecimientos con distancia/estado y navegación inferior fija.
2. Dado el inicio de una inspección, cuando avanza por los cuatro pasos (Visita, Hallazgos, Fotos y Firma, Emisión), entonces cuenta con indicadores de progreso por paso, carga controlada de fotografía y firma con integridad verificada, revisión previa y confirmación idempotente con comprobante preliminar.
3. Dado el inspector en terreno, cuando accede a Historial y Actas Digitales o a Soporte POLTUR y Protocolo de Campo, entonces puede filtrar sus inspecciones por estado y consultar los canales de asistencia policial y protocolo ante obstrucción sin desbordamiento horizontal.

### US5 — Portal del prestador y administración de identidades, RBAC y bitácora (P1)

Como prestador turístico o administrador TI, quiero gestionar mis expedientes de subsanación con cronología e historial, o administrar cuentas, roles RBAC y la bitácora de auditoría inmutable bajo un diseño consistente.

**Prueba independiente** Iniciar sesión como prestador para revisar el expediente y presentar una subsanación con archivos; luego iniciar sesión como administrador TI para crear o editar una cuenta, consultar la matriz de roles y filtrar la bitácora inmutable de auditoría.

1. Dado un prestador autenticado, cuando consulta Mi Expediente, entonces visualiza la cabecera acreditada del establecimiento, la tarjeta de expediente y plazo de subsanación, las actas observadas, la zona de carga de evidencias con conservación ante reintentos, constancias de descargos previos y cronología del proceso.
2. Dado un administrador TI autenticado, cuando accede a Usuarios y Auditoría, entonces visualiza indicadores de cuentas y seguridad, tabla filtrable de usuarios con acciones de alta/edición, la matriz institucional de los roles del sistema y la bitácora de auditoría de solo lectura con filtros por actor y acción.

### Casos límite

- Ausencia de coincidencias en búsquedas del directorio público o en filtros de tablas privadas.
- Errores de red, indisponibilidad temporal del servidor (503) o sesión expirada con preservación de datos ingresados.
- Código QR inexistente, revocado o adulterado en la verificación pública.
- Dispositivos estrechos de 390 px sin desplazamiento horizontal no deseado y con áreas táctiles cómodas.
- Diferencia entre capacidades ilustradas en maqueta (p. ej. integraciones externas RENIEC/SUNAT/PIDE o GPS en vivo) y las operaciones reales disponibles en el sistema, informando claramente el estado real sin simular acciones inexistentes.

## Requisitos

### Requisitos funcionales

- **FR-001.** Adoptar de forma consistente el sistema de diseño visual institucional "SIFITUR Huamanga v2.0.0": superficie alabastro/sillar (`#FBF9F6`), verde esmeralda obsidiana (`#002622` / `#0A3D38` / `#0F2421`), acentos bronce (`#7C5713` / `#B0853E` / `#FFDEAE`), tipografía `Plus Jakarta Sans` e `Instrument Sans`, iconografía `Material Symbols Outlined` y geometría de tarjetas y radios especificada.
- **FR-002.** Mantener la correspondencia visual y estructural de las 13 pantallas del proyecto de referencia en Stitch (`projects/682234370921757919`) distribuidas entre el portal público y la consola institucional/móvil.
- **FR-003.** Conservar el funcionamiento completo del portal público sin dependencia de JavaScript en el navegador para la búsqueda, filtrado, navegación y verificación de fichas QR.
- **FR-004.** Integrar las operaciones reales existentes del sistema en todas las vistas privadas (autenticación, recuperación, operativos, rutas, inspecciones, evidencias SHA-256, actas PDF, subsanaciones, padrón, formalidad/QR, usuarios, auditoría e indicadores), mostrando mensajes claros ante errores o indisponibilidad.
- **FR-005.** Garantizar diseño adaptable sin desbordamiento horizontal en escritorio (1280-1440 px) y móvil (390 px), navegación por teclado con enlace de salto al contenido y foco visible.
- **FR-006.** Conservar la redacción integral en español en toda la interfaz, etiquetas accesibles y documentación generada.

### Entidades clave

- **Sistema de diseño institucional**: Tokens de color, tipografía, espaciado, radios, bordes y elevación aplicados en ambos portales.
- **Pantalla de referencia**: Cada una de las 13 vistas del proyecto Stitch mapeada a una ruta pública o a una vista/rol de la consola.
- **Prestador turístico**: Entidad consultable públicamente (campos autorizados) y gestionable en padrón, credenciales QR y expedientes.
- **Operativo, Ruta e Inspección**: Flujo de programación de operativos, asignación de rutas, registro de acta en cuatro pasos y consulta de historial.
- **Expediente, Subsanación y Sanción (PAS)**: Seguimiento de observaciones, plazos, descargos con evidencias y evaluación administrativa.
- **Usuario, Rol y Evento de Auditoría**: Gestión de accesos institucionales, segregación por roles e historial inmutable de eventos.

## Criterios de éxito

- **SC-001.** Las 13 pantallas de la referencia Stitch v2 cuentan con correspondencia verificable en el portal público (3 pantallas) y en la consola institucional/móvil (10 pantallas/vistas).
- **SC-002.** Los dos paquetes frontend compilan sin errores y las pruebas automatizadas del proyecto continúan ejecutándose sin regresiones en contratos ni reglas de dominio.
- **SC-003.** El portal público funciona íntegramente con JavaScript desactivado en las rutas `/`, `/directorio` y `/qr/:id`.
- **SC-004.** Ninguna pantalla presenta desbordamiento horizontal en anchos de 390 px y 1440 px, y todas mantienen contraste, foco visible y navegación por teclado.

## Supuestos

- El backend y los contratos REST actuales de la rama definen las operaciones persistentes reales; las secciones informativas o protocolos de apoyo (como la guía de soporte POLTUR o las tarjetas de referencia normativa) se presentan fielmente al diseño sin alterar la seguridad ni inventar mutaciones inexistentes.
- Las etiquetas accesibles esenciales verificadas por los recorridos automatizados existentes se conservan o mantienen compatibilidad para no romper regresiones funcionales.
