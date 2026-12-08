# Plan de implementación — Amazon ECR

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa infra/aws-hybrid/ecr.tf y guía propia. Dos repositorios con tags SHA inmutables. Coordinación de Terraform -target para el arranque.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
