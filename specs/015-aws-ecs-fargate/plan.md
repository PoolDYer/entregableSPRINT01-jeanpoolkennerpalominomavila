# Plan de implementación — AWS ECS Fargate

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa infra/aws-hybrid/ecs.tf y migrar-ecs.sh con API y portal 1–2 tareas, worker 1, migración previa, red compatible con el contrato, rollbacks, y variables correctas para dependencias externas. Fijar command para Docker ENTRYPOINT y habilitar fuera de rds/amazon mq. Si agregas guía, usa deploy/aws-hybrid/ecs/.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
