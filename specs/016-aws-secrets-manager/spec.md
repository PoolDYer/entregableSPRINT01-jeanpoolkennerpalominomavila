# Especificación funcional — AWS Secrets Manager e IAM

**Fecha** 2026-12-08 · **Revisión** [Despliegue híbrido](../011-despliegue-hibrido-aws/spec.md)

## Escenario de usuario y pruebas

### US1 — Operar AWS Secrets Manager e IAM en la evaluación

Como operador de SIFITUR, quiero configurar este componente para presentar el sistema desde la nube y documentar su alcance.

## Requisito funcional

- **FR-001.** Los procesos reciben solo los secretos que usan. Terraform conserva referencias y GitHub obtiene acceso temporal por OIDC.

## Criterio de éxito

- **SC-001.** La configuración respeta el contrato común y existe evidencia reproducible que permite verificar FR-001.
