# Plan de implementación — GitHub Actions, Playwright y k6

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa .github/workflows/aws-hibrido.yml y ajustes de pruebas híbridas para build, infra, ECR, migración, smoke, Playwright y k6 desde GitHub; conservar modo completo, origen HTTPS autorizado y carga acotada sintética. Coexistir con cloudflare-pages.yml. Reutilizar workflows/scripts si es sano. Coordina deployment manual y bloqueo de costo.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
