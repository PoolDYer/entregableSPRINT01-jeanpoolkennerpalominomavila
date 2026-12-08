locals {
  data_subnets = [for subnet in aws_subnet.data : subnet.id]
  data_sg      = [aws_security_group.tier["data"].id]
}

resource "aws_db_subnet_group" "db" {
  name       = var.name
  subnet_ids = local.data_subnets
}

resource "aws_db_instance" "primary" {
  identifier                  = "${var.name}-primary"
  engine                      = "postgres"
  engine_version              = "16"
  instance_class              = "db.t4g.small"
  allocated_storage           = 20
  max_allocated_storage       = 100
  storage_type                = "gp3"
  storage_encrypted           = true
  multi_az                    = true
  publicly_accessible         = false
  db_subnet_group_name        = aws_db_subnet_group.db.name
  vpc_security_group_ids      = local.data_sg
  db_name                     = "sifitur"
  username                    = "sifitur"
  manage_master_user_password = true
  backup_retention_period     = 7
  skip_final_snapshot         = false
  final_snapshot_identifier   = "${var.name}-primary-final"
}

resource "aws_db_instance" "reader" {
  identifier             = "${var.name}-reader"
  replicate_source_db    = aws_db_instance.primary.identifier
  instance_class         = "db.t4g.small"
  storage_encrypted      = true
  publicly_accessible    = false
  vpc_security_group_ids = local.data_sg
  skip_final_snapshot    = true
}

resource "aws_elasticache_subnet_group" "cache" {
  name       = var.name
  subnet_ids = local.data_subnets
}

resource "aws_elasticache_replication_group" "cache" {
  replication_group_id       = var.name
  description                = "Cache de consultas publicas SIFITUR"
  engine                     = "valkey"
  engine_version             = "8.1"
  node_type                  = "cache.t4g.micro"
  num_cache_clusters         = 2
  automatic_failover_enabled = true
  multi_az_enabled           = true
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  subnet_group_name          = aws_elasticache_subnet_group.cache.name
  security_group_ids         = local.data_sg
  port                       = 6379
}

resource "random_password" "broker" {
  length  = 32
  special = false
}

resource "aws_secretsmanager_secret" "mq" {
  name                    = "${var.name}/rabbitmq"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "mq" {
  secret_id     = aws_secretsmanager_secret.mq.id
  secret_string = random_password.broker.result
}

resource "aws_mq_broker" "broker" {
  broker_name                = var.name
  engine_type                = "RabbitMQ"
  engine_version             = "4.3"
  host_instance_type         = "mq.m7g.large"
  deployment_mode            = "CLUSTER_MULTI_AZ"
  publicly_accessible        = false
  auto_minor_version_upgrade = true
  subnet_ids                 = local.data_subnets
  security_groups            = local.data_sg

  user {
    username = "sifitur"
    password = random_password.broker.result
  }
}
