# Validación — Mapas de rutas y ficha QR

**Fecha** 2026-12-04

| Verificación | Resultado |
|---|---|
| Requisitos, plan, tareas y quickstart de Spec Kit | Alineados para mapa de ruta y mapa público QR |
| `npm run build:web` tras los cambios de mapa | Aprobado: Vite y Next.js terminaron correctamente |
| Mapa de Mis Rutas | Se renderiza bajo la lista; el selector Mapa GPS mantiene la vista ampliada |
| Mapa de ficha QR | Añadido con marcador, coordenadas, atribución y enlace a OpenStreetMap; se omite sin coordenadas válidas |
| Pruebas automatizadas | No ejecutadas |

## Limitación operativa

El trazo de calles de rutas depende del endpoint configurado en `VITE_GIS_ROUTING_URL`. Si no se obtiene geometría vial, se muestran las visitas sin una línea entre ellas. El mapa público incrustado usa OpenStreetMap y requiere conexión para cargar sus calles.
