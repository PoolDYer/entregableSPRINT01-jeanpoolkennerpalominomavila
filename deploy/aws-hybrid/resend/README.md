# Resend

El trabajador simula correo por defecto para los usuarios ficticios. Para probar entrega real, verifica el dominio o remitente, usa una dirección destinataria de prueba y configura `RESEND_API_KEY` y `EMAIL_FROM` en Secrets Manager. Establece `AWS_SEND_REAL_EMAIL=true` en el entorno GitHub del perfil híbrido antes del siguiente despliegue.

Con datos de prueba, confirma la emisión de un acta y comprueba el evento de entrega en Resend.

[Dominios](https://resend.com/docs/dashboard/domains/introduction) · [Cuotas](https://resend.com/pricing)
