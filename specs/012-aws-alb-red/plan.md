# Plan de implementación — AWS ALB y red

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa infra/aws-hybrid/red-alb.tf con VPC, dos zonas, un ALB compartido, rutas HTTPS para API/portal, red y grupos según el contrato, con guía de DNS del ALB.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
