# Plan de implementación — Cloudflare Pages

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Implementa deploy/cloudflare-pages/ y .github/workflows/cloudflare-pages.yml para publicar consola React con configuración VITE y subdominio en Pages. Reutiliza monorepo Node; la publicación queda manual con secretos del operador. Declara si se usa pages.dev o subdominio y cómo matchea CORS.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
