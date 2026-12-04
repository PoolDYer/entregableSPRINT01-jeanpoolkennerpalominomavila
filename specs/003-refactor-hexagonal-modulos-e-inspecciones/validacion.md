# Validación y convergencia

La especificación, el plan y las tareas se registraron en `664ad7e` antes
de mover el código. El plan de este incremento actualiza el mapa de carpetas
del plan de implementación del Sprint 02.

| Criterio | Evidencia |
|---|---|
| SC-001 | Jest compara los trece archivos de Inspecciones con el árbol del Sprint 01. También verifica raíces de composición y dependencias de dominio y aplicación. |
| SC-002 | Operativos solicita una proyección por lote al servicio de Padrón. Jest comprueba orden de visitas, alcance por inspector y ausencia de SQL sobre la tabla de Padrón en Operativos. |
| SC-003 | Compilación de API y trabajador. 21 de 21 pruebas Jest en cuatro suites, con 85,02 % de cobertura de líneas. El recorrido de navegador verificó las ocho pantallas de Stitch. La comparación completa de OpenAPI conservó las 33 rutas y su contrato. |

El ensayo separado de caída del trabajador y fallo SMTP confirmó la recuperación
del trabajo pendiente, el agotamiento tras tres intentos y la conservación del
acta emitida. Al terminar se reanudó el trabajador normal del laboratorio.

El árbol literal del Sprint 01 se documenta para Inspecciones. Para los demás
módulos se aplican los límites de responsabilidad del ADR-002, con sus propios
controladores, servicios, persistencia y composición según corresponda.
La reorganización conserva el contrato HTTP publicado y las reglas verificadas.
