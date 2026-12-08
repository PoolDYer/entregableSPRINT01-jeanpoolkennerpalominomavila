# Plan de implementación — AWS Certificate Manager

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa infra/aws-hybrid/acm.tf y guía bajo deploy/aws-hybrid/acm/ para un ACM regional existente y validado, sin crear certificados ni tocar DNS.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
