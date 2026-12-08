# Plan de implementación — OpenStreetMap

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Documenta y configura la cartografía pública respetando atribución, URL y política de teselas, sin publicar recursos ni enviar tráfico de carga a OSM. Solo guía propia en deploy/aws-hybrid/openstreetmap/ y su spec, Cloudflare Pages conecta las variables.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
