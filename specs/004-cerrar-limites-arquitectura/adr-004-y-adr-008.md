# Plan técnico para ADR-004 y ADR-008

Este plan describe una implementación futura en un entorno de homologación.
La base de partida es el [catálogo del Sprint 01](../../docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md)
y sus [escenarios de calidad](../../docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md).

## ADR-004 — Integraciones mediante puertos y adaptadores

Hoy Padrón tiene una cola de verificación y un verificador HTTP configurable.
El trabajador entrega correo por SMTP. La primera etapa es acordar con la
entidad operadora el contrato, el acceso, las cuotas, los datos permitidos y
un entorno de pruebas para cada fuente. Registrar quién aprueba la conformidad
y qué se hace ante resultados divergentes.

| Puerto propuesto | Responsabilidad y adaptador | Degradación verificable |
|---|---|---|
| Consulta tributaria de Padrón | Adaptador SUNAT autorizado. Normalizar el RUC y devolver evidencia de verificación con estado y fecha. | Error transitorio mantiene la verificación pendiente. Una respuesta que no cumple el esquema se deriva a revisión. |
| Consulta sectorial de Padrón | Adaptador MINCETUR autorizado. Normalizar categoría, vigencia y referencia sectorial. | Preservar la información recibida y solicitar revisión ante ausencia o contradicción de datos. |
| Cartografía de Operativos e Indicadores | Adaptador GIS con origen, licencia y atribución aprobados. La validación local de polígonos y las coordenadas registradas siguen siendo la base del operativo. | Mantener lista y coordenadas si el mapa no responde. El proveedor limita visualización y enriquecimiento. |
| Entrega de notificaciones | Adaptador de correo o pasarela. Registrar identificador correlacionado y distinguir aceptación del proveedor de entrega confirmada. | Conservar el acta emitida y diferir el envío. Marcar revisión cuando se agoten los intentos. |

1. Definir los contratos en dominio con entradas mínimas y salidas tipadas. Encapsular HTTPS, autenticación del proveedor y traducción de errores en infraestructura. Seleccionar el adaptador con inyección en la raíz del módulo. Mantener claves en el gestor de secretos y limitar el acceso por servicio y ambiente.
2. Reutilizar la cola de verificación de Padrón y la outbox de avisos. Persistir la solicitud junto con la mutación local. Usar identificadores estables por prestador, versión del expediente, proveedor y tipo de solicitud. Descartar resultados de revisiones anteriores. Conservar auditoría de resultado, intento y fecha con los campos mínimos.
3. Ejecutar las consultas en el trabajador con tiempo máximo inicial de 3 s por intento y hasta 3 intentos antes de revisión, conforme a EQ-11. Aplicar espera progresiva y respetar cuotas documentadas. Clasificar los errores permanentes para revisión y reservar los reintentos automáticos para fallos transitorios.
4. Probar cada adaptador con respuestas válidas, incompletas, contradictorias, límite de cuota, timeout y recuperación. En homologación, comprobar que el expediente sigue accesible, la formalidad requiere evidencia válida, cada aviso tiene trazabilidad y la sustitución del adaptador conserva el núcleo y las pruebas de contrato.

**Cierre esperado.** Contratos aprobados, accesos de homologación habilitados,
evidencias de los escenarios EQ-09 y EQ-11 y resultado institucional de cada
integración. La conectividad externa se acredita por proveedor.

## ADR-008 — Recuperación y despliegue redundante

La arquitectura separa continuidad de escritura, lectura tolerante a desfase y
recuperación mediante copias. Antes de dimensionar, acordar RTO y RPO por tipo de
operación. Establecer también el presupuesto de interrupción anual y durante
festividades según EQ-02.

### PostgreSQL, API y caché

1. Desplegar PostgreSQL primaria, un servidor de reserva síncrono en otro dominio de fallo y una réplica asíncrona para lecturas autorizadas. Configurar réplica física, supervisar el retraso y validar que las transacciones críticas esperan persistencia del WAL en la reserva. Definir el comportamiento ante pérdida de la reserva y la autorización necesaria para degradar la garantía. [Replicación síncrona de PostgreSQL 16](https://www.postgresql.org/docs/16/warm-standby.html#SYNCHRONOUS-REPLICATION)
2. Publicar un destino estable de escritura gestionado por el mecanismo de conmutación. Si cae la primaria, aislarla antes de promover la reserva, verificar la marca de WAL y dirigir nuevas conexiones al nodo promovido. Ensayar el retorno del nodo anterior como réplica. Usar un destino separado para lecturas, conservando el control de versión de formalidad. [Conmutación de PostgreSQL 16](https://www.postgresql.org/docs/16/warm-standby-failover.html)
3. Ejecutar dos o más instancias de API y al menos dos trabajadores en dominios de fallo distintos. Configurar balanceo, sondas y retiro de instancias saturadas o caídas. Compartir configuración de sesión y custodia persistente. Aplicar la degradación de Redis hacia PostgreSQL y medir su impacto bajo carga.

### RabbitMQ y almacenamiento

4. Desplegar un clúster de tres nodos RabbitMQ distribuidos y crear una cola de quórum con un nombre nuevo. Conciliar la outbox y drenar la cola anterior antes del corte. Usar mensajes persistentes, confirmación del publicador y acuse manual después de persistir el resultado. Marcar el evento publicado al confirmar una entrega enrutada. Configurar reconexión y permitir redespacho idempotente de mensajes cuyo resultado quede incierto. [Colas de quórum](https://www.rabbitmq.com/docs/quorum-queues) · [Confirmaciones de publicación y consumo](https://www.rabbitmq.com/docs/confirms)
5. Programar copias base y archivado continuo de WAL a almacenamiento separado, con cifrado, retención y restauración a un punto en el tiempo. Aplicar versionado y retención aprobada a la custodia S3. Restaurar en un ambiente aislado y comparar SHA-256 de fotos, firmas y actas referenciadas por PostgreSQL. [Archivado continuo y recuperación de PostgreSQL 16](https://www.postgresql.org/docs/16/continuous-archiving.html)

### Ensayos de aceptación

| Escenario | Prueba y evidencia |
|---|---|
| Caída de API | Retirar una instancia durante carga representativa. Medir errores, duración y continuidad de consulta y registro. |
| Caída de primaria y pérdida de reserva | Registrar operaciones confirmadas y su posición de WAL. Promover de forma controlada. Comparar expedientes, auditoría y outbox antes y después, y medir RTO y RPO. Verificar la política de degradación al perder la reserva. |
| Caída del líder de RabbitMQ y del trabajador | Detener cada uno por separado durante emisión. Verificar continuidad con mayoría, reentrega tras cambio de líder, una sola acta por operación y conservación cuando un aviso falla. Ensayar pérdida de mayoría y recuperación con outbox intacta. |
| Pérdida de Redis o desfase de réplica | Verificar que el resultado de una revocación llega desde una fuente válida, sin depender de la réplica atrasada. |
| Restauración PostgreSQL y S3 | Restaurar una copia en un punto elegido, verificar los hashes y medir tiempo de restauración y datos recuperados. |

Registrar versiones, topología, momento de la falla, momento de recuperación,
operaciones confirmadas y recuperadas, errores y responsables. La evidencia de
estos ensayos complementa la medición operacional continua de los objetivos
de disponibilidad del Sprint 01.
