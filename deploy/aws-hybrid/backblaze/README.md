# Backblaze B2

Configura un bucket privado de evaluación. Usa una App Key limitada al bucket que permita consultar el bucket y leer, escribir y borrar sus objetos. En Secrets Manager registra `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY` (Key ID) y `S3_SECRET_KEY` (Application Key). Deja el bucket creado antes del despliegue. El perfil establece `S3_AUTO_CREATE_BUCKET=false`.

Para comprobar la integración, sube una evidencia sintética desde el flujo de inspección, confirma la inspección y descarga el acta. El adaptador mantiene el cifrado y la validación SHA-256 del proyecto.

La API y el trabajador usan `AWS_REQUEST_CHECKSUM_CALCULATION=WHEN_REQUIRED` para la compatibilidad del SDK con B2 y conservan el SHA-256 de SIFITUR.

[B2 y API S3](https://www.backblaze.com/docs/cloud-storage-s3-compatible-api) · [Configuración de sumas del SDK](https://docs.aws.amazon.com/sdkref/latest/guide/feature-dataintegrity.html)
