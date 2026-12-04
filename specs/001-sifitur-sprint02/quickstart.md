# Verificación prevista

1. Iniciar dependencias locales con Docker Compose y preparar la base mediante
   migraciones y datos sintéticos.
2. Levantar API, trabajador, cliente privado y portal público.
3. Ejecutar Jest y la prueba HTTP de todo el recorrido principal.
4. Generar OpenAPI desde la API local y ejecutar k6 con parámetros y escenarios
   descritos en la especificación.
5. Guardar los resultados, la versión, el entorno, limitaciones y cualquier
   desviación de aceptación en `evidencias/sprint02/`.
