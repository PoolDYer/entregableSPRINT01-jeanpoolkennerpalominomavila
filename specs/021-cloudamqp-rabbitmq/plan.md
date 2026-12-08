# Plan de implementación — CloudAMQP RabbitMQ

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Configura AMQPS para Little Lemur y comprueba compatibilidad con cola durable compartida, reinicio/reconexión y outbox. Trabaja en src/worker.ts si hace falta y guía propia. Preserva el perfil Amazon MQ y el local.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
