# Especificación funcional — GitHub Actions, Playwright y k6

**Fecha** 2026-12-08 · **Revisión** [Despliegue híbrido](../011-despliegue-hibrido-aws/spec.md)

## Escenario de usuario y pruebas

### US1 — Operar GitHub Actions, Playwright y k6 en la evaluación

Como operador de SIFITUR, quiero configurar este componente para presentar el sistema desde la nube y documentar su alcance.

## Requisito funcional

- **FR-001.** El workflow usa el SHA para contenedores y pruebas. El despliegue y la carga se ejecutan explícitamente en el entorno propio.

## Criterio de éxito

- **SC-001.** La configuración respeta el contrato común y existe evidencia reproducible que permite verificar FR-001.
