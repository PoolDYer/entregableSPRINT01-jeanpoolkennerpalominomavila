# Guía de validación rápida — SIFITUR Huamanga Stitch v2

## Requisitos previos

- Node.js >= 20 y dependencias instaladas (`npm ci` o `npm install`).
- Para pruebas integradas en navegador: API NestJS (`3400`), portal público (`3200`) y consola web (`5173`).

## Comprobación de compilación y pruebas unitarias/arquitectura

```powershell
npm run build
npm run build:web
npm test
```

## Verificación visual y funcional de las 13 pantallas

1. **Portal Público (`publico/`, puerto 3200)** — probar con JavaScript desactivado:
   - `/` (Inicio Ciudadano): verificar paleta `#FBF9F6` / `#002622` / `#7C5713`, barra de garantía, buscador, tarjeta Zona Monumental, 4 categorías y accesos.
   - `/directorio`: verificar filtros activos, tarjetas de resultados, estado vacío controlado y canal POLTUR.
   - `/qr/:id`: verificar ficha oficial con acreditaciones, transparencia de datos y variante de código inválido.
2. **Consola Web (`web/`, puerto 5173)**:
   - Login split-screen (`Acceso Institucional`), cambio entre `Personal DIRCETUR` y `Prestador Turístico`, y recuperación.
   - Rol `COORDINADOR`: Operativos y Rutas (secuencia 4 pasos + padrón + esquema sector), Expedientes y Sanciones (actas, plazos, anulación y subsanaciones), Credenciales y Códigos QR (placa QR + padrón).
   - Rol `INSPECTOR` (390 px y desktop): Mis Rutas (Lista/Mapa GPS + barra inferior móvil), Inspección en 4 Pasos, Historial/Actas con filtros y Soporte POLTUR.
   - Rol `PRESTADOR`: Portal del Prestador con pliego de observaciones, carga de evidencias y cronología.
   - Rol `ADMIN_TI`: Usuarios, matriz RBAC de 5 perfiles y Bitácora de Auditoría inmutable.
