# Validación de arquitectura y calidad

**Fecha local** 2026-12-03 · **Entorno** Windows, Docker Desktop y servicios en
loopback, datos sintéticos. API y generador k6 en el mismo equipo.
20 procesadores lógicos y 16 828 968 960 bytes de memoria física.

## Resultados de aceptación local

| Escenario | Ensayo observado | Evidencia |
|---|---|---|
| EQ-01 y EQ-03 | Medición nominal a 1 200 solicitudes/minuto durante 30 minutos y cinco minutos de calentamiento. El estrés progresivo se mide por separado. | [Medición nominal](carga-nominal.json), [estrés](carga-2000-vus.json), [muestreo](recursos-carga.jsonl) |
| EQ-02 | Dos instancias por turnos. Al quitar una, 12 de 12 consultas obtuvieron 200 de la superviviente. Una operación de sesión posterior obtuvo 201. | [Continuidad](calidad-local.json) |
| EQ-04 | Una confirmación creó un trabajo durable con el consumidor detenido. Al iniciar el trabajador se emitió el acta. La copia restaurada de PostgreSQL conservó los vínculos y coincidieron los hashes de 4 objetos. | [Trabajador](recuperacion-trabajador.json), [Restauración](recuperacion.json) |
| EQ-05 | Rechazo de sesión ausente, rol incorrecto y expediente ajeno. La ficha pública omitió campos privados. El proxy local aceptó TLS 1.3 y rechazó 1.2. El S3 emulado devolvió el metadato de solicitud AES-256. | [HTTP](integracion.json), [TLS](tls-local.json), [Objetos](recuperacion.json) |
| EQ-07 | Confirmación concurrente con un evento de auditoría. PostgreSQL rechazó modificaciones y borrado de la bitácora. | [Integración](integracion.json) |
| EQ-08 | Datos de consumo de API, PostgreSQL y Redis, transferencia y fórmula de costo. La aprobación de tarifas y presupuesto pertenece al despliegue institucional. | [Recursos](recursos-carga.jsonl), [Análisis](base-datos-y-cache.md) |
| EQ-09 | Pruebas Jest sustituyen el almacenamiento por un puerto en memoria. La integración usa el adaptador S3. La verificación de capas revisa el núcleo. | [Pruebas de reglas](../../tests/reglas.spec.ts), [Prueba de arquitectura](../../tests/arquitectura.spec.ts) |
| EQ-10 | Ficha caliente, revocación inmediata, Redis ausente y réplica atrasada. | [Integración](integracion.json), [Contingencia](calidad-local.json), [Réplica](replica.json) |
| EQ-11 | Fallo de verificación indica pendiente; timeout local de 3 s, hasta tres intentos y revisión; un fallo SMTP agotado conserva el acta. | [Pruebas del verificador](../../tests/validacion.spec.ts), [Recuperación del trabajador](recuperacion-trabajador.json) |

## Compilación, contrato y regresión

Compilaron la API, la SPA institucional y el portal SSR. Jest aprobó 15 pruebas
en cuatro suites con **81,79 % de cobertura de líneas** en la revisión final.
Se repitió la aceptación con una base vacía y cuatro migraciones. Swagger publicó
33 rutas con esquemas de entrada para POST y PATCH. La prueba en navegador confirmó
la ficha móvil con JavaScript desactivado y la bitácora desde la consola.
[OpenAPI](openapi.json) · [Cobertura](cobertura.json) · [Navegador](navegador.json)

## Carga nominal de 30 minutos

La medición completó **36 001 solicitudes** después de cinco minutos de
calentamiento, a una tasa objetivo de 20 solicitudes/s, con mezcla 95/5.
El P95 de lectura fue **11,28 ms**, el P95 de escritura fue **30,44 ms**,
con **0 % de errores** y **0 iteraciones perdidas**. Se cumplieron los
umbrales del Sprint 01 en este entorno. [Resultado k6](carga-nominal.json)

La API de las dos corridas de carga se inició antes de las correcciones de
convergencia. Usó la primaria y Redis. La revisión final se verificó por
compilación, Jest, integración, recuperación y pruebas de réplica. El informe
de carga acredita la revisión inicial en esa topología.

## Estrés progresivo

k6 alcanzó **2 000 VU** en una rampa de 110 segundos con pausa de un segundo
por iteración. Registró **90 493 solicitudes**, **0 % de errores HTTP**,
**P95 677,47 ms**, P99 900,05 ms y 107 486 994 bytes recibidos. Consistió en
consultas QR a datos sintéticos. Este resultado muestra la degradación de
latencia bajo estrés y se compara por separado con el escenario nominal.

## Límites de las afirmaciones

Las pruebas verificaron comportamiento en laboratorio. La acreditación de
disponibilidad anual de 99,5 %, 99,9 % en festividades, durabilidad contractual
de S3, cifrado de almacenamiento productivo, autoscaling al 70 % y conexiones
reales con SUNAT/MINCETUR/SMS requiere infraestructura y autorización
institucional. Para la estimación de costos se conservaron las magnitudes
medidas y el presupuesto sigue pendiente. La política oficial de riesgo es una
dependencia institucional y se probó con una política sintética declarada.

## Repetir las mediciones

Con la API, el trabajador y Docker activos en el laboratorio, configura las
variables locales definidas en `.env.example`. El preparador usa un entorno
que recibe `JWT_SECRET` y `ADMIN_PASSWORD`, genera datos sintéticos y escribe
el token de prueba fuera del repositorio. Ejecuta cada carga por separado.

```powershell
$env:DATOS_CARGA = Join-Path $env:TEMP 'sifitur-datos-carga.json'
node tests/carga/preparar.mjs
$datos = Get-Content -LiteralPath $env:DATOS_CARGA -Raw | ConvertFrom-Json
$env:PRESTADOR_ID = $datos.prestadorId
$env:TOKEN_COORDINADOR = $datos.token
$env:MODO = 'nominal'
k6 run --summary-export evidencias/sprint02/carga-nominal.json tests/carga/sifitur.js
$env:MODO = 'estres'
k6 run --summary-export evidencias/sprint02/carga-2000-vus.json tests/carga/sifitur.js
Remove-Item -LiteralPath $env:DATOS_CARGA
Remove-Item Env:TOKEN_COORDINADOR
```

El token sintético permite completar ambos períodos de medición sin cambiar el
tiempo de vigencia de las sesiones que emite la aplicación. La medición nominal
combina lecturas QR y escrituras de metadatos con una proporción 95/5.


## Revalidación de la versión final — 2026-12-04

La API medida se compiló en `ad60eed`, con Redis y réplica PostgreSQL de lectura
habilitados. Los commits posteriores de esta revisión cambiaron documentación,
pruebas y evidencias. Git confirmó que el código de API, portales y migraciones
conservó el mismo contenido.

| Corrida | Resultado |
|---|---|
| Nominal, 5 min de calentamiento y 30 min medidos | 36 001 solicitudes durante la medición. P95 lectura 7,99 ms, escritura 21,95 ms. Error 0 % e iteraciones perdidas 0. Los cuatro umbrales pasaron. En la ventana se programaron 34 201 lecturas QR y 1 800 escrituras de metadatos. En el total, incluido el calentamiento, k6 registró 39 902 lecturas y 2 100 escrituras aprobadas. |
| Estrés progresivo, corrida separada | 2 000 usuarios virtuales, 103 699 solicitudes, P95 36,72 ms y error 0 %. Pasó el umbral de errores del estrés. |

Se registraron 37 muestras de CPU y memoria de API, primaria, réplica y Redis.
El generador y los servicios se ejecutaron en el mismo host. Se realizaron también
regresiones puntuales con el mismo entorno local durante la ventana nominal.
Jest aprobó 18 pruebas en cuatro suites y obtuvo 82,85 % de cobertura de líneas.
El contrato de riesgo incluye fecha de evaluación y la regresión HTTP verifica
su formato. Las pruebas añadidas verifican cardinalidad de auditoría, rollback
del alta y expiración y reconstrucción de caché.

[Nominal final](carga-final-nominal.json) · [Estrés final](carga-final-2000-vus.json) ·
[Recursos finales](recursos-carga-final.jsonl) · [Cobertura](cobertura.json) ·
[OpenAPI](openapi.json)
