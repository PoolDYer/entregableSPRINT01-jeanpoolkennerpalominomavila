# ACM

En la región de ECS solicita un certificado público para `api.<dominio>` y `portal.<dominio>` o un comodín `*.<dominio>`. Agrega al DNS los registros de validación provistos por ACM y confirma el estado **Issued**. Guarda el ARN regional en `AWS_ACM_CERTIFICATE_ARN`. Conserva los registros de validación para renovación. Cuando Terraform publique `alb_dns_name`, apunta los CNAME de API y portal al ALB.

[Validación por DNS](https://docs.aws.amazon.com/acm/latest/userguide/dns-validation.html)
