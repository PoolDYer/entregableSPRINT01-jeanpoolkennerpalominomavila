# Modelo de datos

| Agregado | Propiedad y relaciones |
|---|---|
| Usuario, renovación, recuperación | Identidad. Roles institucionales y titular vinculado al padrón. |
| Establecimiento, documento y aviso | Padrón. Un RUC puede corresponder a varios locales. Los avisos se deduplican por documento, fecha de vencimiento y destinatario. |
| Operativo y ruta | Operativos. El polígono y la vigencia temporal delimitan la asignación. |
| Inspección, evidencia y acta | Inspecciones. Borrador, confirmación, emisión o anulación. Originales en S3. |
| Descargo | Subsanaciones. Relación con inspección y titular, presentación y evaluación. |
| Auditoría | Servicio de Auditoría. Evento inmutable en PostgreSQL. |
| Outbox | Infraestructura asíncrona. El cambio de negocio y la solicitud de trabajo se confirman juntos. |

## Restricciones trazables

- `Aviso.clave` es única por destinatario, documento y fecha de vencimiento.
- `Ruta.version` es un entero positivo que incrementa ante una modificación.
- `Inspeccion.operacion` es única y su huella representa el contenido confirmado.
- `Evidencia.sha256` conserva el resumen hexadecimal del original.
- `Recuperacion.tokenHash` identifica un secreto de un uso con caducidad.
- `Auditoria.id` identifica un evento que no acepta actualización ni eliminación.
