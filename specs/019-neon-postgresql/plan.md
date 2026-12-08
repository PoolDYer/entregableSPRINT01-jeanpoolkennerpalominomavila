# Plan de implementación — Neon PostgreSQL

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa compatibilidad de lectura en src/infra/replica.ts preservando gate de revisión y verificación de solo lectura, fallback y comportamiento local/RDS. Documenta endpoints TLS, migraciones y cómo demostrar uso de réplica. Limita cambios a src/infra/replica.ts y guía propia.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
