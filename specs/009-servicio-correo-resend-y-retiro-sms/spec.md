# Especificación funcional — Servicio de correo institucional con Resend y retiro de SMS

**Rama** 009-servicio-correo-resend-y-retiro-sms  
**Fecha** 2026-12-04  
**Estado** Completada  
**Solicitud** Reemplazar la referencia a pasarela SMS por correo institucional con Resend en toda la documentación y habilitar Resend en `src/infra/correo.ts`, `.env.example` y `.env`.

## Requisitos funcionales

- **FR-001.** Habilitar envío por **Resend** en `src/infra/correo.ts` soportando API HTTPS (`RESEND_API_KEY`, `EMAIL_FROM`) con adjuntos PDF base64 y cabecera `X-Entity-Ref-ID`, además de SMTP autenticado/TLS (`SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`) y fallback automático a SMTP local (Mailpit) cuando no hay credenciales Resend configuradas.
- **FR-002.** Declarar las variables en `.env.example` y `.env`.
- **FR-003.** Retirar todas las menciones a pasarela o canal SMS en `README.md`, `docs/`, `diagrams/`, `evidencias/` y `specs/`, sustituyéndolas por el servicio de correo institucional (Resend).
- **FR-004.** Cubrir `Correo` con prueba unitaria real en `tests/operacion-y-reportes.spec.ts` y validar compilación y regresión sin errores.
