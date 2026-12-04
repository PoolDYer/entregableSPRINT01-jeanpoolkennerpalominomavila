# Especificación funcional — Interfaces SIFITUR Huamanga

**Estado** Aprobada para planificación.
**Referencia visual** [Plataforma SIFITUR Huamanga UI/UX](https://stitch.withgoogle.com/projects/14265609467183900050).

## Escenarios de usuario y pruebas

### US1 — Consulta ciudadana y validación de QR (P1)

Como visitante, quiero buscar prestadores, refinar resultados y abrir su ficha pública para comprobar si tienen formalidad vigente.

1. Dado un prestador visible en el padrón, cuando aplico una búsqueda que lo incluye, entonces puedo abrir su ficha desde el resultado.
2. Dado un QR vigente, cuando abro su enlace desde el celular con JavaScript desactivado, entonces veo su acreditación con los campos públicos autorizados.
3. Dado un identificador inválido o una consulta sin coincidencias, cuando abro la ficha o consulto el directorio, entonces recibo el estado correspondiente y una acción para continuar.

### US2 — Coordinación de operativos (P1)

Como coordinador, quiero organizar operativos y asignar rutas a inspectores desde una vista de trabajo.

1. Dado un coordinador autenticado, cuando crea un operativo y asigna una ruta, entonces ve la asignación confirmada y el inspector puede consultarla.
2. Cuando una operación falla, entonces la interfaz explica el fallo y conserva los datos introducidos que pueden reutilizarse.

### US3 — Rutas e inspección de campo (P1)

Como inspector, quiero seleccionar una visita de mi ruta y registrar una inspección desde un celular.

1. Dada una ruta asignada, cuando la abro, entonces puedo elegir un prestador de esa ruta e iniciar la inspección con su contexto.
2. Cuando completo el recorrido de inspección con los archivos requeridos, entonces puedo revisar la información antes de confirmar y consultar el resultado correspondiente.

### US4 — Expediente del prestador (P1)

Como prestador autenticado, quiero consultar mi expediente y enviar la evidencia de una subsanación autorizada.

1. Dado un expediente propio en plazo, cuando envío un descargo válido, entonces puedo verificar su recepción y estado.
2. Dado un expediente ajeno o una operación fuera de plazo, entonces el sistema aplica las restricciones existentes y comunica el resultado.

### US5 — Administración y auditoría (P1)

Como administrador autorizado, quiero gestionar cuentas y consultar eventos de auditoría desde una interfaz coherente con el resto de SIFITUR.

1. Dada una cuenta administrativa, cuando crea o modifica un usuario, entonces el resultado se refleja en el listado y en la auditoría según las reglas del Sprint 02.
2. Dado un perfil sin permisos administrativos, cuando intenta acceder a una función restringida, entonces se aplica la autorización vigente.

### Casos límite

- Resultados vacíos, errores del servidor, sesión vencida y solicitudes en curso.
- Textos largos, operación con teclado y diseño móvil sin desbordamiento de la página.
- Datos o integraciones presentes como ejemplos en el prototipo cuya disponibilidad debe verificarse con el alcance aprobado y los contratos del sistema.

## Requisitos

### Requisitos funcionales

- **FR-001** El catálogo de entrega debe identificar cada pantalla de la referencia visual aprobada y vincularla con una ruta o estado verificable de la aplicación.
- **FR-002** Cada pantalla debe respetar la jerarquía, composición, paleta, tipografía y patrones de interacción de su referencia, con ajustes verificables para móvil y accesibilidad.
- **FR-003** Las acciones, estados y listados deben operar con datos reales del sistema o informar su disponibilidad conforme al alcance aprobado.
- **FR-004** Conservar los recorridos y las reglas de autorización, privacidad, auditoría y verificación pública del Sprint 02.
- **FR-005** Implementar los recorridos públicos, de coordinación, inspección, subsanación y administración especificados en las historias.
- **FR-006** El contenido de la interfaz, la especificación, el plan, las tareas y las evidencias de aceptación deben estar en español.

### Entidades clave

Pantalla de referencia, rol, prestador, operativo, ruta, inspección, expediente, usuario y evento de auditoría.

## Criterios de éxito

- **SC-001** Cada pantalla confirmada de Stitch tendrá una correspondencia visual y funcional con evidencia en navegador.
- **SC-002** Los cinco recorridos anteriores pasarán con datos de laboratorio y perfiles apropiados.
- **SC-003** Se verificarán navegación por teclado, foco visible y ausencia de desbordamiento global a 390 y 1440 píxeles.
- **SC-004** Los recorridos públicos conservarán el acceso SSR a la ficha QR y las pruebas de regresión del Sprint 02 seguirán pasando.

## Supuestos

- La aplicación local de la rama sprint02-arreglado define la base funcional.
- El proyecto de Stitch confirmado contiene ocho pantallas. Los datos de ejemplo y las integraciones institucionales ilustradas requieren respaldo de los contratos para presentarse como disponibles.
