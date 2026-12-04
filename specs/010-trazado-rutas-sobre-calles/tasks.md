# Tareas — Trazado de rutas sobre calles

**Insumos** [spec.md](spec.md) · [plan.md](plan.md) · [research.md](research.md) · [quickstart.md](quickstart.md)

## Fase 1 — Preparación

- [X] T001 Documentar `VITE_GIS_ROUTING_URL` y su valor predeterminado en `.env.example`.

## Fase 2 — Fundamentos

- [X] T002 Inyectar la URL de rutas independiente de teselas en `web/src/main.jsx`. FR-002.

## Fase 3 — US1 · Ver recorridos alineados con la red vial

- [X] T003 [US1] Consultar y validar la geometría ordenada de calles y dibujarla en `web/src/MapaGis.jsx`. FR-001, FR-003.
- [X] T004 [US1] Eliminar la conexión recta del fallback de rutas y conservar etiquetas/estado accesible en `web/src/vistas.jsx` y `web/src/MapaGis.jsx`. FR-003, FR-004, SC-001, SC-002, SC-003.

## Fase 4 — US2 · Configurar el servicio de rutas

- [X] T005 [US2] Documentar la configuración, el fallback local y los escenarios de aceptación en `specs/010-trazado-rutas-sobre-calles/quickstart.md`. FR-002, FR-005, SC-004.

## Fase final — Validación

- [X] T006 Revisar el cambio contra `specs/010-trazado-rutas-sobre-calles/spec.md` y registrar cualquier limitación operativa en `specs/010-trazado-rutas-sobre-calles/validacion.md`.
- [X] T007 [US1] Mantener visible el mapa georreferenciado debajo de la lista de visitas en modo Lista y conservar Mapa GPS como vista ampliada en `web/src/vistas.jsx`.

## Fase 5 — US3 · Mapa público del prestador

**Meta**: Mostrar la ubicación pública del prestador en su ficha QR usando las coordenadas registradas.

**Prueba independiente**: Abrir una ficha válida con coordenadas y confirmar el marcador y la atribución; abrir una sin coordenadas y confirmar que no se inventa una ubicación.

- [X] T008 [US3] Añadir mapa público centrado en coordenadas registradas con marcador, atribución y enlace externo responsivo en `publico/app/qr/[id]/page.js` y `publico/app/estilos.css`.

## Dependencias y orden

T001 precede a T002; T002 precede a T003. T004 usa la geometría producida por T003. T005 puede completarse en paralelo con T003. T006 cierra las tareas previas.

## Estrategia de implementación

Completar primero la configuración, luego el trazo GIS y su degradación. Los criterios de US1 son el alcance mínimo que corrige el problema visible.
