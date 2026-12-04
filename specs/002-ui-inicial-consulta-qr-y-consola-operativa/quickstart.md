# Verificar las interfaces

Arrancar el [laboratorio del Sprint 02](../001-plataforma-base-padron-inspecciones-qr/quickstart.md). Ejecutar `npm run build:web` y las pruebas de integración del sprint. Abrir los portales en 390 y 1440 píxeles, realizar una consulta, abrir una ficha QR con JavaScript desactivado y recorrer cada área de la consola con una cuenta del rol correspondiente. Registrar incidencias y resultado por pantalla.

En Windows, con Python, Playwright y Chrome instalados, se puede automatizar el recorrido completo sobre una base de datos local de pruebas.

```powershell
$env:ADMIN_PASSWORD = node --env-file=.env -p 'process.env.ADMIN_PASSWORD'
py tests/interfaces-stitch.py
```

La prueba crea cuentas, un prestador, un operativo y un expediente de laboratorio propios para cada ejecución.
Define `CAPTURAS_STITCH` con una carpeta local si necesitas guardar los ocho estados de pantalla.

En otra copia del repositorio, selecciona esta funcionalidad antes de ejecutar las comprobaciones de Spec Kit.

```powershell
$env:SPECIFY_FEATURE_DIRECTORY='specs/002-ui-inicial-consulta-qr-y-consola-operativa'
./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireSpec -RequireTasks -IncludeTasks
```
