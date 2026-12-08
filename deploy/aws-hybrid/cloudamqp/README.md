# CloudAMQP Little Lemur

Crea una instancia RabbitMQ **Little Lemur** en CloudAMQP. Selecciona una región cercana a Ohio si está disponible. Guarda la URL completa `amqps://…` como `AMQP_URL` en AWS Secrets Manager. Conserva el nombre del host, puerto TLS y vhost que entrega CloudAMQP.

El perfil híbrido usa la cola durable `sifitur.trabajos` sin declaración de cuórum y el trabajador corre en ECS. Si se corta la conexión, ECS repone la tarea y el outbox permite retomar pendientes. Para la demo verifica una inspección de prueba hasta la descarga de su PDF y revisa los logs del worker.

[Plan Little Lemur](https://www.cloudamqp.com/plans/) · [Guía de conexión](https://www.cloudamqp.com/docs/index.html)
