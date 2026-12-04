# Convergencia — Sprint 02

**Fecha local** 2026-12-03

La revisión posterior a la implementación contrastó las siete historias, los
catorce requisitos funcionales y los cinco criterios de éxito con el código,
el contrato y los resultados disponibles. Los hallazgos T020–T025 se anotaron
en el registro antes de aplicar las correcciones. La regresión posterior validó
las correcciones y una instalación desde una base vacía.

| Alcance | Evidencia de cierre |
|---|---|
| Identidad y autorización | Renovación rotativa, recuperación de un uso, revocación y casos negativos de rol y expediente en Jest y HTTP. |
| Padrón, vigencias y riesgo | Alta, actualización e historial, deduplicación real de avisos y límites de fecha. Política sintética para probar el cálculo y estado pendiente sin política institucional. |
| Operativos e inspecciones | Versiones de ruta, borrador, confirmación concurrente, integridad de evidencia y persistencia del trabajo junto a la auditoría. |
| Actas y descargos | PDF recuperado con hash, correo local y tres intentos sin invalidar el acta. Presentación tardía y evaluación comprobadas. |
| Consulta, indicadores y auditoría | Portal SSR, QR, fallback a primaria, exportaciones y bitácora de solo anexado. |
| Calidad y entrega | Compilación de las tres aplicaciones, 15 pruebas Jest, 81,79 % de cobertura de líneas, OpenAPI y resultados nominal y de estrés. |

**Resultado** Se completaron las tareas de construcción y medición local de la
primera versión. La disponibilidad anual y festiva, el autoscaling y los
contratos institucionales siguen pendientes de evidencia en despliegue real.
El informe identifica qué versión atendió cada ensayo y documenta los límites.
Las invocaciones independientes de Codex CLI quedaron bloqueadas en Windows.
Se aplicaron las habilidades de la instalación oficial en la sesión principal
y se ejecutaron los scripts de preparación y verificación de Specify.

[Informe de validación](../../evidencias/sprint02/validacion.md) ·
[Trazabilidad de commits y actividades](../../evidencias/sprint02/trazabilidad.md)

## Cierre revisado — 2026-12-04

T026 se verificó con el contrato OpenAPI y una regresión HTTP que exige la
fecha de evaluación también en estado pendiente. T027 se verificó con las dos
corridas de k6 sobre el código definitivo, la mezcla 95/5 y el registro de
consumo. T029–T031 precisaron reglas y trazabilidad y agregaron pruebas
de expiración, eventos de auditoría y reversión transaccional. Pasaron
18 pruebas en cuatro suites con 82,85 % de cobertura de líneas.

| Criterio | Evidencia |
|---|---|
| SC-001 | [Carga nominal](../../evidencias/sprint02/carga-final-nominal.json) y [estrés hasta 2 000 VU](../../evidencias/sprint02/carga-final-2000-vus.json). |
| SC-002 | [Recuperación de datos y objetos](../../evidencias/sprint02/recuperacion.json), [procesamiento durable](../../evidencias/sprint02/recuperacion-trabajador.json) y [continuidad](../../evidencias/sprint02/calidad-local.json). |
| SC-003 | [Regresión HTTP](../../evidencias/sprint02/integracion.json), [auditoría y TTL](../../tests/integracion.spec.ts) y [réplica atrasada](../../evidencias/sprint02/replica.json). |
| SC-004 | [Sustitución del adaptador](../../tests/reglas.spec.ts), [reintentos](../../tests/validacion.spec.ts) y [consumo y estimación](../../evidencias/sprint02/base-datos-y-cache.md#costos-y-capacidad). |
| SC-005 | [OpenAPI](../../evidencias/sprint02/openapi.json), [cobertura](../../evidencias/sprint02/cobertura.json), [navegador](../../evidencias/sprint02/navegador.json) y [configuración de CI](../../.github/workflows/ci.yml). La rama se verificó localmente. No hay una ejecución remota de Actions acreditada. |

Se completaron dos invocaciones separadas de `$speckit-analyze` y una de
`$speckit-converge` con Codex CLI en modo de solo lectura. La sesión principal
ejecutó el comprobador oficial y suministró los artefactos y resultados como
entrada porque el proceso aislado no pudo abrir PowerShell. La primera revisión
identificó brechas de trazabilidad. La segunda motivó T031. La revisión de
convergencia no identificó una brecha adicional de implementación en el material
aportado y señaló integrar mediciones y referencias, que se incorporan en este
cierre. Este registro se refiere a las invocaciones de revisión de 4 de diciembre,
no sustituye el historial de ejecución de las etapas iniciales.

Se cierran los criterios de la **primera versión en laboratorio**. La política
de riesgo autorizada, la fijación institucional del plazo de descargo, los
servicios externos reales y las metas de disponibilidad del despliegue
requieren evidencia de la entidad operadora.

## Revalidación de la instancia local

La API, el trabajador y los dos portales se verificaron con la infraestructura
de Compose. La instancia usa una base, una cola y un depósito aislados para
preservar los datos del laboratorio anterior. Se aplicaron las cuatro
migraciones y se verificó el acceso con la cuenta semilla.

T032 cerró la brecha de reproducibilidad de SC-002. El ensayo partió de la base
y el depósito configurados en `.env`, restauró PostgreSQL a una base temporal y
verificó SHA-256 de foto, firma, descargo y acta. Los destinos externos de
PostgreSQL y S3 fueron rechazados antes de conectarse.
[Evidencia de recuperación](../../evidencias/sprint02/recuperacion.json).

Esta ejecución aprobó 18 de 18 pruebas de Jest en cuatro suites, con 82,98 %
de cobertura de líneas. También pasaron el acceso a la consola en navegador, el
QR móvil con JavaScript desactivado, la contingencia de Redis, la continuidad
tras detener una instancia de prueba y TLS 1.3 en el proxy de laboratorio.
Una verificación k6 de 10 segundos a 20 peticiones por segundo registró cero
errores en la ventana medida. Las mediciones de capacidad de SC-001 siguen
respaldadas por las corridas completas enlazadas arriba.
