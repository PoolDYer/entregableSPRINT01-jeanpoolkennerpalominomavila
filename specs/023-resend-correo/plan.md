# Plan de implementación — Resend

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Configura el correo por HTTPS con el adaptador existente, modo demo por defecto, y guía propia de activación y dominio. Si necesitas cambios, limita a src/infra/correo.ts.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
