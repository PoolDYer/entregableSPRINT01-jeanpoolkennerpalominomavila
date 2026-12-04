# Especificación funcional — Alineación del código con Sprint 01

## Escenarios de usuario y pruebas

### US1 — Localizar las responsabilidades del sistema

Como mantenedor, quiero identificar la raíz de cada módulo, su entrada HTTP y su persistencia. Dado el árbol de referencia del Sprint 01, al inspeccionar Inspecciones encuentro los trece archivos previstos y las dependencias apuntan hacia el núcleo.

### US2 — Consultar sin romper la propiedad de datos

Como mantenedor, quiero que Operativos obtenga el resumen de las visitas mediante Padrón. Dada una ruta asignada, el inspector recibe las mismas visitas, en el orden asignado y limitadas a sus rutas. La SQL de Operativos consulta solo sus datos; Padrón publica la proyección mínima.

### US3 — Conservar la ejecución local

Como usuario, quiero mantener los recorridos y contratos HTTP que ya uso. Dadas la API y la cola locales, la inspección se confirma, genera un acta, notifica y conserva el comportamiento de reintentos. Los portales y sus direcciones permanecen operativos.

## Requisitos

- **FR-001** Ubicar los módulos de negocio en `src/modules/` y adoptar el árbol exacto de Inspecciones previsto en el [diseño interno](../../docs/03-diseño-de-software/diseño-interno/diseño-interno-de-modulos.md).
- **FR-002** Separar el núcleo de Inspecciones, sus casos de uso de registro y emisión, la presentación REST, los adaptadores de PostgreSQL, S3, PDF y notificación, y la raíz de composición.
- **FR-003** En los demás módulos, separar entrada HTTP, composición y lógica de trabajo. Encapsular persistencia y colaboración mediante servicios y puertos de acuerdo con ADR-002.
- **FR-004** Exponer el resumen de visitas desde Padrón y consumirlo desde Operativos sin lectura directa de `prestadores` en Operativos.
- **FR-005** Conservar HTTP, roles, almacenamiento, migraciones aplicadas y reglas del Sprint 02.

## Criterios de éxito

- **SC-001** Una prueba del árbol y de dependencias detecta archivos o importaciones contrarias al diseño de Inspecciones.
- **SC-002** La prueba de arquitectura y la regresión verifican la propiedad de la consulta de visitas, su orden y su alcance por inspector.
- **SC-003** Compilan API y trabajador. Las suites Jest y los recorridos de Stitch siguen funcionando con la misma base de laboratorio.

## Alcance

El incremento cambia la organización del código y los límites documentados. Las diferencias funcionales entre el diseño preliminar y los contratos HTTP ya publicados se conservan para una especificación funcional propia.
