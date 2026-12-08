# Plan de implementación — OSRM

## Contexto técnico

Usar los procesos y los adaptadores existentes de SIFITUR. Este incremento sigue el [contrato de integración](../011-despliegue-hibrido-aws/contracts/configuracion.md).

## Estructura y alcance

Configura y documenta VITE_GIS_ROUTING_URL para el perfil híbrido, fallback vigente y límites de servicio. Solo guía propia en deploy/aws-hybrid/osrm/ y su spec; no modifiques web/src/main.jsx compartido ni hagas carga a OSRM público.

## Comprobación constitucional

Los datos de evaluación son ficticios, los secretos quedan fuera de Git y los resultados en la nube se distinguen de la revisión local.
