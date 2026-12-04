# Plan de implementación

TypeScript y NestJS mantienen la API y el trabajador. La raíz de composición,
infraestructura compartida, migraciones, clientes web y contratos siguen al
plan del Sprint 02. El directorio de negocio pasa a `src/modules`. El árbol
documentado de Inspecciones prevalece para ese módulo.

## Constitución

Las capas internas de Inspecciones dependen de sus contratos y de Node estándar.
Operativos recibe la proyección de visitas de Padrón. La composición inyecta
adaptadores. Se conservan transacciones y permisos del Sprint 02.

## Orden

Mover módulos y actualizar puntos de entrada. Separar Inspecciones con el árbol
literal. Separar presentación y composición de los otros módulos y reparar
la consulta de rutas. Ejecutar la regresión.

## Estructura que sustituye a la del primer plan de implementación

| Responsabilidad | Ruta |
|---|---|
| Composición y entradas | `src/app.module.ts`, `src/main.ts`, `src/worker.ts` |
| Módulos de negocio | `src/modules/` |
| Módulo de referencia | `src/modules/inspecciones/`, con el árbol literal del Sprint 01 |
| Cálculo y configuración de riesgo | `src/modules/riesgo/` |
| Recursos compartidos y migraciones | `src/infra/`, `migrations/`, `compose.yml` |
| Consola, portal y verificaciones | `web/`, `publico/`, `tests/` |
