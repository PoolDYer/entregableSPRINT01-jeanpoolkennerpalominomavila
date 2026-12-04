# Contratos REST previstos

La API publica Swagger en `/docs` y la instantánea generable en `/docs-json`.

| Área | Recursos previstos bajo /api/v1 |
|---|---|
| Identidad | auth/login, auth/refresh, auth/recuperar, auth/restablecer, usuarios |
| Padrón | prestadores, prestadores/:id/documentos, prestadores/:id/formalidad, avisos |
| Operativos | operativos, operativos/:id/rutas, rutas/mias |
| Inspección | evidencias, inspecciones, inspecciones/:operacion/confirmar, acta y anulación |
| Descargos | subsanaciones con recepción y evaluación autorizadas |
| Portal público | publico/directorio y publico/qr/:id |
| Indicadores | indicadores, indicadores/exportar con xlsx, pdf y geojson |
| Auditoría | auditoria, solo Administración TI |

Las operaciones privadas usan bearer JWT. Respuestas 401/403 distinguen ausencia
de autenticación y permiso insuficiente. Se esperan 409 en conflictos de versión
o reutilización con otro contenido y 422 para evidencia inválida.
