# Investigación

El ADR-002 y el diseño interno exigen dependencias hacia aplicación y dominio.
La auditoría identificó imports directos en tres controladores y publicación
de repositorios concretos entre módulos. Se conservan las operaciones actuales
mediante contratos y composición NestJS.
