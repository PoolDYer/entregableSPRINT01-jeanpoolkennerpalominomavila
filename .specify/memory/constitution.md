# Constitución de SIFITUR Huamanga

## Principios fundamentales

### I. Especificar antes de implementar

Cada incremento DEBE partir de requisitos comprobables y criterios de aceptación
versionados. El plan y las tareas DEBEN quedar revisados con Spec Kit antes de
incorporar código del incremento. La convergencia DEBE mostrar qué fue validado
y registrar cualquier obligación pendiente con evidencia.

### II. Monolito modular con dependencias hacia el dominio

La API DEBE componerse como monolito modular NestJS, con propiedad de datos por
módulo. En Inspecciones se DEBEN separar dominio, casos de uso, presentación y
adaptadores. El dominio y los casos de uso DEBEN ejecutar sus reglas sin depender
de NestJS, SQL, S3 o RabbitMQ. Las dependencias externas se conectan por puertos.

### III. Autorización, privacidad y auditoría

Toda ruta privada DEBE autenticar al usuario y verificar su rol y el acceso
al expediente cuando corresponda. La consulta pública DEBE limitarse a los
campos autorizados. Las mutaciones críticas y su evento de auditoría DEBEN
confirmarse juntos. La bitácora DEBE impedir modificación y eliminación.

### IV. Integridad y continuidad de los datos

PostgreSQL DEBE evolucionar con migraciones versionadas. Confirmar una inspección
DEBE ser idempotente y persistir la solicitud de procesamiento con la operación.
Fotografías, firmas y actas DEBEN conservar integridad SHA-256 y custodia de objetos.
RabbitMQ transporta los trabajos durables. La lectura pública usa caché Redis con
vencimiento e invalidación y DEBE poder recurrir a la base si cae Redis.

### V. Evidencia de calidad reproducible

Toda entrega DEBE incluir contrato OpenAPI, pruebas Jest y cobertura, regresión
de flujos críticos y medición de los escenarios aplicables. Se DEBEN registrar
entorno, duración real, número de solicitudes, errores, percentiles y resultados.
Los objetivos de disponibilidad anual o integraciones institucionales se
acreditan con evidencia del entorno correspondiente.

## Restricciones adicionales

Las decisiones del Sprint 01 y los identificadores RF, AC, ADR, RC y EQ son la
referencia del Sprint 02. Las divergencias requieren motivación y una tarea
explícita. Las pruebas de carga y de fallos se realizan con datos sintéticos en
un entorno local controlado. Las credenciales de producción quedan fuera del
repositorio. La metodología de riesgo debe tener versión y autoridad de origen.

## Flujo de desarrollo y comprobaciones

La secuencia requiere constitución, especificación, aclaración cuando haya
ambigüedades, plan, lista de verificación, tareas, análisis, implementación y
convergencia. Las tareas se cierran con pruebas observables. CI DEBE comprobar
compilación y Jest. La aceptación incluye REST/Swagger, análisis de base y caché,
pruebas de integración y carga progresiva hasta 2 000 usuarios virtuales.

## Gobernanza

Esta constitución se verifica en el plan, durante el análisis y al converger.
Una revisión debe vincular las excepciones con su justificación, alcance y
evidencia. Los cambios de principios se registran con versión semántica.
Las supresiones incompatibles incrementan la versión mayor, las nuevas reglas
la menor y las aclaraciones la de parche.

**Versión** 1.0.0 · **Ratificada** 2026-12-03 · **Última modificación** 2026-12-03
