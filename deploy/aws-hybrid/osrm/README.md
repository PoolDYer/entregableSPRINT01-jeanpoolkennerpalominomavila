# OSRM

Para la demostración, Pages fija `VITE_GIS_ROUTING_URL` al endpoint público de rutas o al endpoint HTTPS compatible que configures en GitHub. El adaptador conserva el respaldo que muestra los puntos cuando falla el cálculo sobre calles. Revisa manualmente en la consola una ruta de prueba y confirma que la geometría sigue las calles en el sentido correcto.

[k6 se limita a la API de SIFITUR](../../../tests/carga/aws-evaluacion.js). Los servicios cartográficos públicos se usan solo para la navegación normal de la demo.

[API de OSRM](https://project-osrm.org/docs/v5.24.0/api/)
