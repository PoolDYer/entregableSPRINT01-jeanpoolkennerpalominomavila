# Plan de implementación — AWS Secrets Manager e IAM

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa infra/aws-hybrid/secrets.tf con rol de ejecución y mapas ECS por componente según el contrato. No almacenes valores secretos en Terraform. Documenta OIDC y permisos operativos mínimos requeridos con guía propia, sin otorgar acceso.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
