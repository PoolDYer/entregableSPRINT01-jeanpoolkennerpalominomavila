# Cloudflare Pages

Crea un proyecto Pages de tipo Direct Upload con `sprint03-completo` como rama de producción. En el entorno GitHub `cloudflare-pages` agrega `AWS_EVAL_DOMAIN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_PAGES_PROJECT` y el secreto `CLOUDFLARE_API_TOKEN` con permiso de edición de Pages para la cuenta. Ejecuta **Consola SIFITUR en Cloudflare Pages**. Usa la URL final `https://<proyecto>.pages.dev` o `https://consola.<dominio-de-evaluacion>` en `SIFITUR_CONSOLE_URL` para CORS.

La compilación publica `web/dist`. Las variables `VITE_*` se incluyen en el navegador. Restringe por origen cualquier clave pública de mapas.

[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Dominio personalizado](https://developers.cloudflare.com/pages/configuration/custom-domains/)
