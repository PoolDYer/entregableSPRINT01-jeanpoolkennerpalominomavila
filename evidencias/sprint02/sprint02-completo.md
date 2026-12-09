# Sprint 02 — Evidencias

### 1. Inicio de Spec Kit

![Captura 1. Inicio de Spec Kit](./imagenes-sprint02/01-speckit-inicializacion.png)

- **Qué se hizo:** se ejecutó `specify init` para preparar el proyecto con la integración de agente indicada en la terminal.
- **Qué muestra:** la herramienta instaló el CLI y detectó que la carpeta ya contenía archivos; pidió confirmación porque combinar las plantillas podía sobrescribir contenido.
- **Resultado:** la terminal queda a la espera de confirmación `[y/N]` para continuar.

### 2. Inicialización y configuración de Spec Kit

![Captura 2. Configuración de Spec Kit](./imagenes-sprint02/02-speckit-configuracion.png)

- **Qué se hizo:** se continuó la inicialización con `--force`, se eligió integración `agy` y scripts PowerShell (`ps`), y se instalaron los recursos del proyecto.
- **Qué muestra:** las verificaciones de herramientas, la instalación de la integración, scripts compartidos, constitución y workflows.
- **Resultado:** el proceso finaliza con `Project ready` y los pasos visibles de inicialización aparecen completados.

### 3. Proyecto Spec Kit listo

![Captura 3. Proyecto listo y siguientes pasos](./imagenes-sprint02/03-speckit-proyecto-listo.png)

- **Qué se hizo:** se revisó el mensaje posterior a la inicialización.
- **Qué muestra:** avisos informativos sobre compatibilidad de PowerShell y protección de la carpeta de agentes, además del inicio de la guía de próximos pasos.
- **Resultado:** Spec Kit declara el proyecto listo.

### 4. Comandos sugeridos para el trabajo con especificaciones

![Captura 4. Comandos y skills sugeridos](./imagenes-sprint02/04-speckit-siguientes-pasos.png)

- **Qué se hizo:** se revisó la guía de comandos de Spec Kit para especificar, planificar, generar tareas, implementar y converger el trabajo.
- **Qué muestra:** también enumera skills opcionales de aclaración, análisis y checklist.
- **Resultado:** se muestran los comandos sugeridos para las siguientes etapas de especificación e implementación.

### 5. Estructura de especificaciones del repositorio

![Captura 5. Carpetas de especificaciones](./imagenes-sprint02/05-estructura-specs.png)

- **Qué se hizo:** se inspeccionó en Visual Studio Code la carpeta `specs`.
- **Qué muestra:** especificaciones separadas para plataforma, Sprint 02, arquitectura, pruebas, interfaces, GIS, correo, despliegue híbrido y proveedores.
- **Resultado:** las especificaciones aparecen organizadas en carpetas por tema.

### 6. Documentación Swagger de salud

![Captura 6. Swagger y ruta de salud](./imagenes-sprint02/06-swagger-salud-documentacion.png)

- **Qué se hizo:** se abrió Swagger en `http://127.0.0.1:3400/docs`.
- **Qué muestra:** la API SIFITUR Huamanga versión 0.2.0, contrato OpenAPI 3.0 y la ruta `GET /api/v1/salud`, cuya respuesta documentada es HTTP 200.
- **Resultado:** Swagger carga y muestra la documentación de `GET /api/v1/salud` con respuesta esperada HTTP 200; no aparece una ejecución de esa ruta.

### 7. Inicio de sesión desde Swagger

![Captura 7. Inicio de sesión Swagger con credenciales sensibles ocultas](./imagenes-sprint02/07-swagger-login-redactada.png)

- **Qué se hizo:** se envió una solicitud `POST /api/v1/auth/login` con la cuenta administrativa de prueba.
- **Qué muestra:** respuesta HTTP 201 con el usuario de rol `ADMIN_TI` y los campos de tokens de autenticación.
- **Resultado:** inicio de sesión aceptado con HTTP 201. La copia incorporada oculta la clave y los tokens de acceso y renovación.

### 8. Pruebas unitarias y de frontend con Jest

![Captura 8. Resultado de npm test](./imagenes-sprint02/08-pruebas-unitarias-jest.png)

- **Qué se hizo:** se ejecutó `npm test` desde la raíz del proyecto.
- **Qué muestra:** pruebas de API, worker, controladores, padrón, servicios, frontend, infraestructura, repositorios, reglas y arquitectura.
- **Resultado:** **17 suites y 108 pruebas aprobadas**, sin fallos, en **20.411 s**.

### 9. Pruebas de integración con Jest

![Captura 9. Resultado de las pruebas de integración](./imagenes-sprint02/09-pruebas-integracion-jest.png)

- **Qué se hizo:** se ejecutó la suite `tests/integracion.spec.ts` contra los servicios locales con persistencia real.
- **Qué se comprobó:** recorrido de API, almacenamiento, worker y correo; un evento por alta y por cambio de cuenta; reversión del alta si falla auditoría; expiración y reposición del caché público; e idempotencia y plazo de alertas.
- **Resultado:** **1 suite y 5 pruebas aprobadas** en **70.534 s**.

### 10. Resumen global de cobertura

![Captura 10. Resumen de cobertura](./imagenes-sprint02/10-cobertura-resumen.png)

- **Qué se hizo:** se ejecutó `npm run test:cov` y se revisó el reporte de Jest/Istanbul.
- **Resultado:** cobertura global de **99.64%** en sentencias, **98.95%** en ramas, **98.61%** en funciones y **99.9%** en líneas. En archivos individuales, la captura muestra ramas de `main.ts` en 87.5% y funciones de `worker.ts` en 92.3%.

### 11. Cobertura de módulos — primera parte

![Captura 11. Detalle de cobertura de módulos, primera parte](./imagenes-sprint02/11-cobertura-modulos-1.png)

- **Qué se hizo:** se revisó el detalle de cobertura de los módulos de consulta, identidad, indicadores e inspecciones.
- **Resultado:** las filas visibles registran 100% en las métricas mostradas.

### 12. Cobertura de módulos — segunda parte

![Captura 12. Detalle de cobertura de módulos, segunda parte](./imagenes-sprint02/12-cobertura-modulos-2.png)

- **Qué se hizo:** se revisó el detalle de cobertura de infraestructura, operativos y padrón.
- **Resultado:** se muestran ramas de `src/modules/operativos/infraestructura/repositorio-postgres.ts` en 80%, ramas de `geocodificador.ts` en 93.75% y funciones de `padron.ts` en 94.44%; otras filas visibles registran 100%.

### 13. Cierre de la corrida de cobertura

![Captura 13. Resultado final de test:cov](./imagenes-sprint02/13-cobertura-resultado-final.png)

- **Qué se hizo:** se observó el resumen final de la corrida `npm run test:cov`.
- **Resultado:** **19 suites y 122 pruebas aprobadas** en **72.441 s**.

### 14. Configuración de carga secuencial k6

![Captura 14. Escenarios secuenciales de k6](./imagenes-sprint02/14-k6-configuracion-secuencial.png)

- **Qué se hizo:** se ejecutó `k6 run tests/carga/sifitur-secuencial.js`.
- **Qué muestra:** siete etapas de carga: 50, 100, 250, 500, 1,000, 1,500 y 2,000 usuarios virtuales. Cada etapa dura 1 minuto 30 segundos, con 30 segundos de subida y 60 segundos de meseta; la ejecución total configurada es de 10 minutos 30 segundos.
- **Resultado de esta captura:** confirma el escenario y el comienzo de la ejecución; los resultados por etapa aparecen en la captura 15.

### 15. Resultados de carga k6

![Captura 15. Tabla de resultados k6](./imagenes-sprint02/15-k6-resultados.png)

- **Qué se hizo:** se evaluaron las consultas QR con carga secuencial hasta 2,000 usuarios virtuales.
- **Criterio mostrado:** P95 menor a 3,000 ms y errores menores a 1%.
- **Resultado:** las siete etapas aparecen como `Cumple`, con **0.00% de errores**. El P95 va de 7.5 ms a 50 usuarios a 2,488 ms a 2,000 usuarios; el promedio en la última etapa es 904.2 ms. El resumen registra 290,104 iteraciones completadas y 5,400 interrumpidas al terminar la duración configurada.

### 16. Pruebas E2E de navegador con Playwright

- **Qué se hizo:** se ejecutó `py tests/interfaces-stitch.py` contra la API, el worker y los dos frontends locales. Se recorrieron 14 vistas y se guardó cada captura en `evidencias/sprint02/playwright/`.
- **Resultado general:** prueba aprobada; se verificaron los flujos de ciudadanía, coordinación, inspección, prestador, administración y consulta de indicadores.

| Captura | Flujo comprobado | Resultado |
|---|---|---|
| [01. Inicio ciudadano](./playwright/01-inicio-ciudadano.png) | Carga del portal público y accesibilidad móvil. | Vista cargada y validada. |
| [02. Directorio público](./playwright/02-directorio-publico.png) | Búsqueda del establecimiento de prueba. | El resultado del directorio se mostró correctamente. |
| [03. Verificación QR](./playwright/03-verificacion-qr.png) | Consulta de la ficha pública y su código QR. | La ficha vigente se verificó. |
| [04. Coordinación operativa](./playwright/04-coordinacion-operativa.png) | Creación de operativo y guardado de ruta. | La ruta quedó disponible para el inspector. |
| [05. Credenciales QR](./playwright/05-credenciales-qr.png) | Emisión de credenciales para establecimientos. | El código QR se generó en la interfaz. |
| [06. Rutas del inspector](./playwright/06-rutas-del-inspector.png) | Consulta de visitas asignadas en vista móvil. | Se validaron la lista y el mapa GPS. |
| [07. Revisión de inspección](./playwright/07-revision-de-inspeccion.png) | Registro de observación, fotografía y firma. | El formulario llegó a la revisión antes de confirmar. |
| [08. Historial de actas](./playwright/08-historial-actas.png) | Consulta de las actas del inspector. | La vista de actas firmadas se cargó. |
| [09. Soporte POLTUR](./playwright/09-soporte-poltur.png) | Consulta de asistencia policial. | Se mostró el contacto de soporte. |
| [10. Expedientes y sanciones](./playwright/10-expedientes-sanciones.png) | Selección de expediente y fijación de plazo. | El plazo de subsanación se registró. |
| [11. Expediente del prestador](./playwright/11-expediente-del-prestador.png) | Envío de descargo y archivo de prueba. | El descargo apareció en el expediente. |
| [12. Evaluación de subsanación](./playwright/12-evaluar-subsanacion.png) | Revisión y evaluación del descargo. | La evaluación quedó registrada. |
| [13. Administración y auditoría](./playwright/13-administracion-y-auditoria.png) | Alta, edición de cuenta y consulta de bitácora. | Se encontraron los eventos de creación y actualización. |
| [14. Indicadores y métricas](./playwright/14-indicadores-metricas.png) | Consulta de indicadores institucionales. | Se visualizaron establecimientos, cobertura, informales y fecha de corte. En esta ejecución: 22 establecimientos, 27.27 % de cobertura y 12 informales. |

- **Registro de ejecución:** [ejecucion.txt](./playwright/ejecucion.txt).

