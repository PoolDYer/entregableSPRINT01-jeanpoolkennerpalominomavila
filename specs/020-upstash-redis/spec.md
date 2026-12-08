# Especificación funcional — Upstash Redis

**Fecha** 2026-12-08 · **Revisión** [Despliegue híbrido](../011-despliegue-hibrido-aws/spec.md)

## Escenario de usuario y pruebas

### US1 — Operar Upstash Redis en la evaluación

Como operador de SIFITUR, quiero configurar este componente para presentar el sistema desde la nube y documentar su alcance.

## Requisito funcional

- **FR-001.** Usar Redis por TLS con el adaptador existente. Una falla de Redis deja operativa la consulta a PostgreSQL.

## Criterio de éxito

- **SC-001.** La configuración respeta el contrato común y existe evidencia reproducible que permite verificar FR-001.
