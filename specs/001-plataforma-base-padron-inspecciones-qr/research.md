# Decisiones investigadas

- **ADR-001/002.** Separar módulos en una composición NestJS y mantener el dominio
  de inspecciones libre de detalles técnicos. Un único backend facilita el
  despliegue de laboratorio. Los puertos permiten verificar cambios de proveedor.
- **ADR-003.** Usar Redis en lecturas repetidas y fallback a PostgreSQL. Medir
  frío, caliente e invalidación sin atribuir a Redis resultados no medidos.
- **ADR-006/008.** Un outbox durable evita perder el despacho tras confirmar
  PostgreSQL. Un almacenamiento S3 separa binarios del esquema transaccional.
- **RC01.** Next.js SSR para el portal ciudadano y React SPA para los dos roles
  web privados. Interacción mediante REST.
- **RC04/06/08.** La infraestructura de producción y la conectividad institucional
  requieren acceso y ambiente propio. Se representan contratos y modos degradados
  en el entorno local y se mantienen visibles las diferencias de validación.
