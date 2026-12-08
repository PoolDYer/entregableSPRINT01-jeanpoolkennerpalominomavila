# Plan de implementación — Upstash Redis

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Configura Upstash rediss:// usando el cliente Redis existente, sin perder degradación a base. Trabaja en src/modules/consulta/infraestructura/cache.ts si hace falta y guía propia. Verifica requisitos TLS y cuotas.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
