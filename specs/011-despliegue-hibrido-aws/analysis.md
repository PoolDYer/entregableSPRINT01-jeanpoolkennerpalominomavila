# Revisión cruzada de Spec Kit

**Alcance.** Especificación, plan, contrato, tareas y criterios de éxito del
despliegue híbrido de evaluación.

| Requisito | Escenario | Implementación o evidencia |
| --- | --- | --- |
| FR-001 | US1 · entrada por HTTPS | Certificado, balanceador, consola Pages y comprobación de los tres orígenes. |
| FR-002 | US1 · servicios separados | Definiciones y tareas ECS para API, portal y trabajador. |
| FR-003 | US2 · lectura y resiliencia | Adaptadores Neon, Upstash y CloudAMQP. Evidencias de réplica, caché y procesamiento pendiente. |
| FR-004 | US1 · acta descargable | Backblaze B2 privado y trabajador con servicio de correo opcional. |
| FR-005 | US3 · entrega reproducible | Workflow con OIDC, Playwright y k6 para el dominio controlado de evaluación. |
| FR-006 | US3 · seguridad y costos | Secreto por referencia, despliegue explícito y condiciones de crédito. |
| FR-007 | US3 · trazabilidad por tecnología | Conversaciones, ramas aisladas y especificaciones 012 a 026. |

La prueba controlada en la nube se dedica a datos ficticios y al entorno
autorizado, conforme al cambio de alcance solicitado para la rúbrica.
La verificación remota, los percentiles, los objetivos de cobertura y el
consumo real requieren registrar sus resultados por separado.
