# Validación y convergencia — Interfaces SIFITUR

La planificación quedó en el commit `194eee9`, antes de la implementación. Se
utilizó el proyecto original confirmado de Stitch como referencia visual.
Se revisó la cobertura cruzada de los seis requisitos, cinco historias,
cuatro criterios y nueve tareas. Cómo se verificó cada criterio:

| Criterio | Resultado |
|---|---|
| SC-001 | Ocho pantallas implementadas y comprobadas en Chrome, con una captura de cada pantalla. La correspondencia de Stitch a la aplicación está en [pantallas](contracts/pantallas.md). |
| SC-002 | Se creó un operativo, se asignó una ruta, se confirmó una inspección en cuatro pasos, se emitió el acta y se presentó un descargo. También se creó y desactivó una cuenta y se comprobaron ambos eventos asociados a su identificador. |
| SC-003 | Se comprobaron el enlace de salto con teclado y la ausencia de desbordamiento horizontal en las pantallas públicas, inspector y prestador a 390 px, y en coordinación y administración a 1440 px. |
| SC-004 | Se verificó el QR en SSR con JavaScript desactivado. Jest aprobó 18 pruebas de cuatro suites y registró 82,73 % de cobertura de líneas. Pasaron la compilación del backend, las dos compilaciones web y la prueba previa de navegador. |

La verificación se ejecutó contra API, PostgreSQL, Redis, RabbitMQ y S3 del
laboratorio. Se pueden reproducir los escenarios con
[la guía local](quickstart.md). La composición se adaptó a datos y permisos
verificables. El plano representa coordenadas registradas, y el GPS en vivo,
el acceso con DNIe y las cifras ilustrativas quedan fuera del contrato local.
