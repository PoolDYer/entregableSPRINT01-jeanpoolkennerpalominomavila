# Plan de implementación — Interfaces SIFITUR desde Stitch

## Contexto técnico

React y Vite conservan la consola autenticada y Next.js conserva la presentación pública desde el servidor. NestJS, PostgreSQL, Redis, el trabajador, la custodia S3 y los contratos del Sprint 02 sostienen los recorridos. Se reutilizan autenticación, esquemas y reglas de autorización.

## Constitución

La especificación precede a la implementación. Los cambios de presentación no alteran la separación del dominio. Se preservan permisos, proyección pública, auditoría, validación de originales y protección del QR. Se exige verificación con datos locales, navegador y regresión Jest.

## Diseño y entregas

1. Adoptar Manrope, Inter, verde institucional, cabecera oscura y superficies claras en las dos aplicaciones.
2. Implementar las tres pantallas públicas con búsqueda, enlaces QR, estados vacíos e indisponibilidad desde SSR.
3. Implementar cinco pantallas por rol, reutilizando el cliente HTTP existente y presentando los datos disponibles con sus estados reales.
4. Validar operaciones y resultados por rol, navegación pública sin JavaScript, diseño adaptable y compilación.

El [contrato de pantallas](contracts/pantallas.md) identifica las ocho referencias. Los [criterios de arranque](quickstart.md) describen la verificación.
