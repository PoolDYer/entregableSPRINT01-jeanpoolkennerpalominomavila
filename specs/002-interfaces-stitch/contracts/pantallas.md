# Contrato de pantallas

| Pantalla de Stitch | Identificador | Correspondencia |
|---|---|---|
| Inicio ciudadano | 0322df320f6448e2bc7122188a670520 | `/` |
| Directorio público | 56cbfe3b01f34d0b8cf28d7610096cef | `/directorio` |
| Verificación QR | 0e38ad76e50941dda6e39ea006972264 | `/qr/:id` |
| Coordinación de operativos | c097106d79b6411b8af639a9f7e037ee | Consola, rol coordinador, Operativos y rutas |
| Expediente del prestador | ddeff1ac21034a9a9954c15f2cf36d9d | Consola, rol prestador, Mi expediente |
| Mis rutas | 9bac2c361802495889cfbda41f31a840 | Consola, rol inspector, Mis rutas |
| Inspección en cuatro pasos | 76ac9aee1d0a4328b867adeecfd6f305 | Consola, rol inspector, Fiscalización |
| Administración y auditoría | 88a6383217cc45ddb0580dcf290c5eda | Consola, rol administrador, Usuarios y Auditoría |

Las pantallas se limitan a los roles y datos autorizados por la API. Los errores de red, la ausencia de resultados y los permisos insuficientes se muestran explícitamente.

## Consultas de soporte

- `GET /api/v1/publico/directorio` combina `q`, `categoria` y `distrito` opcionales. Un término de once dígitos coincide por RUC exacto. Otros términos coinciden por nombre comercial o razón social. Los filtros ignoran mayúsculas. La respuesta conserva los campos públicos vigentes y el límite de 40 fichas.
- `GET /api/v1/operativos/:id/rutas` devuelve identificador, inspector, prestadores y versión de las rutas del operativo para el rol coordinador. Guardar una ruta conserva el control de versión de la API.
- `GET /api/v1/rutas/mias` conserva los campos existentes y agrega `visitas` con identificador, nombre, dirección, distrito, categoría y coordenadas. La proyección está limitada a los prestadores de las rutas de la sesión.

El plano de las vistas privadas usa las coordenadas registradas. El GPS en vivo, el acceso con DNIe y las métricas ilustrativas del prototipo requieren contratos institucionales propios.
