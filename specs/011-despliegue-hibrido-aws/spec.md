# Especificación funcional — Despliegue híbrido de SIFITUR

**Rama** codex/011-despliegue-hibrido-aws
**Fecha** 2026-12-07
**Estado** En implementación
**Solicitud** Configurar el stack de evaluación íntegramente en la nube, con una conversación y una especificación por tecnología.

## Escenarios de usuario y pruebas

### US1 — Demostrar los flujos en la nube (P1)

Como responsable de la entrega, quiero abrir consola, portal y API para demostrar una inspección, generar un acta y consultar un QR mediante datos ficticios.

**Prueba independiente** Verificar los tres orígenes HTTPS y completar el recorrido de inspección, acta descargable y consulta QR.

### US2 — Acreditar escalado, réplica y caché (P2)

Como evaluador, quiero distinguir el escalado web, las lecturas dedicadas y el caché, con resultados verificables.

**Prueba independiente** Registrar eventos de escalado de API y portal, demostrar una lectura consistente en el origen dedicado y comprobar un acierto posterior de caché.

### US3 — Reproducir la entrega (P3)

Como operador, quiero asociar configuración y evidencia a una revisión, conocer el consumo esperado y conservar los secretos fuera del repositorio.

**Prueba independiente** Revisar los artefactos asociados al commit y el despliegue manual en el entorno propio de evaluación.

### Casos límite

- Si se pierde una conexión, las consultas pueden recuperarse y los trabajos de actas permanecen en el registro durable.
- Si la réplica no tiene la revisión requerida, se recurre a la primaria.
- Si falta un secreto o un dominio, identificar el requisito antes de activar el entorno. Registrar las cuotas de cada proveedor.

## Requisitos

### Requisitos funcionales

- **FR-001.** Publicar consola, portal y API con HTTPS y acceso autorizado.
- **FR-002.** Ejecutar API, portal dinámico y trabajador como procesos separados.
- **FR-003.** Configurar lectura dedicada, mensajería durable y caché con degradación.
- **FR-004.** Almacenar evidencias privadas y emitir actas descargables. El correo real se habilita expresamente.
- **FR-005.** Ejecutar el control de calidad en la nube con datos sintéticos y despliegue explícito.
- **FR-006.** Mantener secretos fuera de Git y evitar alta de recursos facturables durante la preparación.
- **FR-007.** Mantener un chat y un incremento Spec Kit por tecnología.

### Entidades clave

- **Entorno de evaluación** agrupa orígenes, procesos, dependencias y evidencias.
- **Trabajo de acta** es una operación durable vinculada a una inspección ficticia.
- **Evidencia** relaciona resultados y métricas con un entorno y una revisión.

## Criterios de éxito

- **SC-001.** Responden los tres orígenes HTTPS y se registra el flujo de acta y QR.
- **SC-002.** La API y el portal admiten escalado de una a dos instancias. La evidencia distingue configuración y uso observado.
- **SC-003.** Se observa una consulta sobre lectura dedicada y un acierto de caché en una consulta pública.
- **SC-004.** Existen instrucciones reproducibles y reportes por revisión. Los valores secretos quedan fuera del código.

## Supuestos

- Se usará un dominio de evaluación controlado y las cuentas autorizadas de los proveedores.
- El crédito de AWS tiene saldo y cobertura limitada. La activación requiere revisar el costo real.
- La réplica de lectura acredita escalado de consultas. La recuperación Multi-AZ se verifica en el perfil completo existente.
