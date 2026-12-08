# Decisiones de integración

- ECS Fargate comparte un ALB. Las tareas salen por IPv4 pública desde dos subredes de evaluación y admiten tráfico de entrada HTTP solo desde el grupo del ALB. El trabajador no expone puertos. Se prescinde de NAT dedicadas para acotar el costo de la demo.
- Neon usa un endpoint de escritura y otro de lectura, con cómputo separado sobre almacenamiento compartido. Se conserva la comprobación de revisión y el respaldo a la primaria.
- CloudAMQP Little Lemur es RabbitMQ compartido. El worker se conecta con AMQPS y puede usar la cola durable del proveedor; el modo cuórum del perfil completo queda aparte.
- Cloudflare Pages publica la consola. El dominio de evaluación se valida con un certificado regional de ACM y DNS bajo control del operador.
- El workflow usa OIDC, etiqueta de imagen por SHA y ejecución explícita. El estado de Terraform contiene referencias de secretos, y el operador carga los valores fuera de Git.
