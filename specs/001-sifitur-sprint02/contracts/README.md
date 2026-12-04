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

## Resultado de la evaluación de riesgo

`GET /api/v1/prestadores/{id}/riesgo` devuelve `fecha_evaluacion` como fecha y hora ISO 8601 en UTC, tanto para una evaluación calculada como para un resultado pendiente. La política puede ser nula si no hay una configurada. El puntaje y el desglose aparecen cuando existen política y datos suficientes. [OpenAPI verificado](../../../evidencias/sprint02/openapi.json).

## Proyección ciudadana

El directorio y el QR devuelven identificador, nombre, categoría, dirección, distrito, coordenadas, formalidad y `fecha_actualizacion` de la ficha. El correo y el RUC quedan fuera de esta proyección, al igual que actas y evidencias.

## Estados y criterios de frontera

- **Riesgo.** `nivel` es `PENDIENTE` o BAJO, MEDIO, ALTO, CRITICO. `datos` expone hechos comprobables. Una política aprobada se configura con versión, autoridad, pesos y umbrales. Solo con esa política y sus hechos completos se devuelve el nivel calculado, autoridad, puntaje y desglose. Si faltan hechos, puede aparecer la versión con estado pendiente y sin puntaje.
- **Directorio y QR.** El directorio solo enumera fichas con formalidad vigente. Un QR válido con ficha vigente responde 200. Un identificador válido sin ficha, vencido o revocado devuelve 404, sin exponer datos de la ficha.
- **Evidencia.** La carga multipart exige archivo, UUID de prestador, tipo y resumen SHA-256 hexadecimal. Se admite foto PNG/JPEG, firma PNG y descargo PNG/JPEG/PDF. El máximo es 5 MiB. Un hash o tipo binario inválido se rechaza con 422; el límite de transporte puede responder 413.
- **Descargo.** El plazo se registra como fecha y hora con zona para un acta emitida. La hora de recepción del servidor fija la comparación. Una recepción exactamente en el límite es oportuna. Si no hay plazo o acta emitida, la presentación se rechaza con 409.
