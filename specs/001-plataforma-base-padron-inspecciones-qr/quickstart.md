# Ejecutar y verificar SIFITUR

## Arrancar el laboratorio

Requisitos: Node.js 22, Docker Compose, PowerShell y k6 para medir.

```powershell
npm ci
docker compose -p sifitur-sdd up -d --wait
Copy-Item .env.example .env
# Completa JWT_SECRET y ADMIN_PASSWORD con valores locales propios.
npm run migrate
npm run seed
npm run build
npm start
```

En otras terminales, desde la raíz:

```powershell
npm run start:worker
npm --workspace web run dev -- --host localhost --strictPort
npm --workspace publico run dev
```

- API `http://127.0.0.1:3400/api/v1`, Swagger `http://127.0.0.1:3400/docs`
  y OpenAPI `http://127.0.0.1:3400/docs-json`.
- Consola `http://localhost:5173`, portal ciudadano `http://localhost:3200`
  y correo de laboratorio `http://127.0.0.1:58025`.
- La cuenta semilla tiene correo `admin@sifitur.test`; usa la clave elegida al
  configurar `.env`.

## Validar

```powershell
npm run build:web
$env:JEST_INTEGRACION = '1'
$env:GUARDAR_EVIDENCIA = '1'
npm run test:cov -- --coverageReporters=text-summary --coverageReporters=json-summary
node --env-file=.env tests/recuperacion.mjs
node tests/tls-local.mjs
```

La integración necesita la API creada por Jest, el trabajador y los servicios
de Docker. Carga `ADMIN_PASSWORD` en el entorno para la prueba. Usa solo datos
desechables. El recorrido prueba identidad, padrón, operativo, inspección,
acta, descargo, consulta, reportes y auditoría.

Ejecuta la recuperación después del recorrido integral para contar con un acta,
una foto y una firma. Si usas una base aislada en el mismo Compose, el nombre
debe empezar por `sifitur_`. Configura `DATABASE_URL` y `S3_BUCKET` en el
mismo `.env` que leen la API y el trabajador.

Las instrucciones y condiciones de carga se conservan en
[validación](../../evidencias/sprint02/validacion.md). La evidencia de cada
actividad se vincula en [trazabilidad](../../evidencias/sprint02/trazabilidad.md).

## Réplica opcional de laboratorio

```powershell
node scripts/replica-preparar.mjs
$env:DB_LECTURA_URL = 'postgres://sifitur:desarrollo@127.0.0.1:55434/sifitur'
```

Abre o reinicia la API con esa variable para leer desde la réplica cuando esté
al día. Ejecuta `node tests/replica.mjs` con la infraestructura local y la
cuenta de carga ya preparadas para comprobar el retraso controlado y la
contingencia a la primaria.
