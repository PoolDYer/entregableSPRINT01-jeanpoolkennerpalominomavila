# Especificación — Dirección de dependencias del ADR-002

## Historias y aceptación

- **US1.** Como mantenedor, quiero que la entrada REST de Inspecciones, Operativos e Indicadores colabore con la aplicación. Los adaptadores concretos se seleccionan en la composición.
- **US2.** Como mantenedor, quiero que los módulos consumidores se comuniquen mediante servicios o contratos públicos. Inspecciones e Indicadores deben conservar sus consultas, y la validación de rutas debe compartir la transacción de confirmación.
- **US3.** Como responsable del despliegue, quiero un plan para ADR-004 y ADR-008 con contratos, responsabilidades, migración, degradación, pruebas y evidencia de aceptación.

## Requisitos y criterios

- **FR-001** Limitar los controladores a entradas HTTP y operaciones de aplicación.
- **FR-002** Retirar repositorios concretos de las API públicas de Inspecciones y Operativos. Conservar el árbol de trece archivos de Inspecciones.
- **FR-003** Conservar rutas, permisos, estados, transacciones, formatos y reintentos.
- **FR-004** Documentar una implementación futura y sus criterios verificables para ADR-004 y ADR-008.
- **SC-001** La prueba arquitectónica detecta accesos directos desde controladores y entre módulos a adaptadores de otro módulo.
- **SC-002** El OpenAPI completo coincide con la versión anterior y pasan compilación, Jest y el recorrido local de Stitch.

## Cambio de alcance de las integraciones

El plan institucional contempla el directorio sectorial, cartografía GIS y
notificaciones. El RUC se conserva como dato declarativo del padrón. Sprint 01
y el Sprint 02 vigente deben mostrar el mismo alcance de proveedores y puertos.
