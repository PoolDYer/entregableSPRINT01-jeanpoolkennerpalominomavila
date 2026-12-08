# Especificación funcional — Neon PostgreSQL

**Fecha** 2026-12-08 · **Revisión** [Despliegue híbrido](../011-despliegue-hibrido-aws/spec.md)

## Escenario de usuario y pruebas

### US1 — Operar Neon PostgreSQL en la evaluación

Como operador de SIFITUR, quiero configurar este componente para presentar el sistema desde la nube y documentar su alcance.

## Requisito funcional

- **FR-001.** Las lecturas usan el endpoint de Neon si está en modo de solo lectura y tiene una revisión suficiente. Revertir a la primaria si falla.

## Criterio de éxito

- **SC-001.** La configuración respeta el contrato común y existe evidencia reproducible que permite verificar FR-001.
