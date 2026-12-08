resource "aws_ecr_repository" "app" {
  for_each             = toset(["backend", "portal"])
  name                 = "${var.name}/${each.key}"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration { scan_on_push = true }
}

resource "aws_ecs_cluster" "app" {
  name = var.name
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

data "aws_iam_policy_document" "ecs_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "execution" {
  name               = "${var.name}-ecs-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_trust.json
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "secrets" {
  name = "read-deployment-secrets"
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = ["secretsmanager:GetSecretValue"]
      Resource = [
        var.external_secret_arn,
        aws_db_instance.primary.master_user_secret[0].secret_arn,
        aws_secretsmanager_secret.mq.arn
      ]
    }]
  })
}

locals {
  db_env = {
    AWS_DB_HOST = aws_db_instance.primary.address
    AWS_DB_USER = "sifitur"
  }
  db_secret = {
    AWS_DB_PASSWORD = "${aws_db_instance.primary.master_user_secret[0].secret_arn}:password::"
  }
  external = {
    for name in toset([
      "JWT_SECRET", "ADMIN_PASSWORD", "S3_ENDPOINT", "S3_BUCKET", "S3_REGION",
      "S3_ACCESS_KEY", "S3_SECRET_KEY", "RESEND_API_KEY", "EMAIL_FROM"
    ]) : name => "${var.external_secret_arn}:${name}::"
  }
  s3 = { for name, value in local.external : name => value if startswith(name, "S3_") }
  email = var.send_real_email ? {
    RESEND_API_KEY = local.external.RESEND_API_KEY
    EMAIL_FROM     = local.external.EMAIL_FROM
  } : {}
  execution = {
    api = {
      image = "backend", command = ["dist/main.js"], port = 3400, cpu = 512, memory = 1024
      env = merge(local.db_env, {
        AWS_DB_READER_HOST    = aws_db_instance.reader.address
        HOST                  = "0.0.0.0"
        PORT                  = "3400"
        REDIS_URL             = "rediss://${aws_elasticache_replication_group.cache.primary_endpoint_address}:6379"
        WEB_URL               = local.url.consola
        PUBLIC_URL            = local.url.portal
        S3_AUTO_CREATE_BUCKET = "false"
      })
      secrets = merge(local.db_secret, local.s3, { JWT_SECRET = local.external.JWT_SECRET })
    }
    portal = {
      image   = "portal", command = [], port = 3200, cpu = 512, memory = 1024
      env     = { API_URL = local.url.api, WEB_URL = local.url.consola, PORT = "3200" }
      secrets = {}
    }
    worker = {
      image = "backend", command = ["dist/worker.js"], port = null, cpu = 256, memory = 512
      env = merge(local.db_env, {
        AWS_MQ_ENDPOINT       = aws_mq_broker.broker.instances[0].endpoints[0]
        RABBITMQ_QUORUM       = "true"
        S3_AUTO_CREATE_BUCKET = "false"
        SIFITUR_DEMO_SINK     = tostring(!var.send_real_email)
      })
      secrets = merge(local.db_secret, local.s3, local.email, { AWS_MQ_PASSWORD = aws_secretsmanager_secret.mq.arn })
    }
    migrations = {
      image   = "backend", command = ["deploy/aws/migrar.cjs"], port = null, cpu = 256, memory = 512
      env     = local.db_env
      secrets = merge(local.db_secret, { ADMIN_PASSWORD = local.external.ADMIN_PASSWORD })
    }
  }
  task_subnets = [for subnet in aws_subnet.app : subnet.id]
  task_sg      = aws_security_group.tier["app"].id
}

resource "aws_cloudwatch_log_group" "app" {
  for_each          = local.execution
  name              = "/ecs/${var.name}/${each.key}"
  retention_in_days = 14
}

resource "aws_ecs_task_definition" "app" {
  for_each                 = var.image_tag == null ? {} : local.execution
  family                   = "${var.name}-${each.key}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = tostring(each.value.cpu)
  memory                   = tostring(each.value.memory)
  execution_role_arn       = aws_iam_role.execution.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }
  container_definitions = jsonencode([merge({
    name        = each.key
    image       = "${aws_ecr_repository.app[each.value.image].repository_url}:${var.image_tag}"
    essential   = true
    environment = [for name, value in each.value.env : { name = name, value = value }]
    secrets     = [for name, value in each.value.secrets : { name = name, valueFrom = value }]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-region        = var.region
        awslogs-group         = aws_cloudwatch_log_group.app[each.key].name
        awslogs-stream-prefix = "app"
      }
    }
    }, length(each.value.command) == 0 ? {} : { command = each.value.command },
    each.value.port == null ? {} : { portMappings = [{ containerPort = each.value.port, protocol = "tcp" }] }
  )])
}

resource "terraform_data" "migrations" {
  count            = var.image_tag == null ? 0 : 1
  triggers_replace = aws_ecs_task_definition.app["migrations"].arn
  provisioner "local-exec" {
    interpreter = ["bash", "-c"]
    command     = "bash migrar-ecs.sh"
    working_dir = path.module
    environment = {
      ECS_CLUSTER = aws_ecs_cluster.app.name
      ECS_TASK    = aws_ecs_task_definition.app["migrations"].arn
      ECS_NETWORK = jsonencode({ awsvpcConfiguration = {
        subnets = local.task_subnets, securityGroups = [local.task_sg], assignPublicIp = "DISABLED"
      } })
    }
  }
  depends_on = [aws_route_table_association.app, aws_iam_role_policy.secrets, aws_iam_role_policy_attachment.execution]
}

resource "aws_ecs_service" "app" {
  for_each                          = var.image_tag == null ? toset([]) : toset(["api", "portal", "worker"])
  name                              = each.key
  cluster                           = aws_ecs_cluster.app.id
  task_definition                   = aws_ecs_task_definition.app[each.key].arn
  launch_type                       = "FARGATE"
  platform_version                  = "LATEST"
  desired_count                     = 2
  availability_zone_rebalancing     = "ENABLED"
  wait_for_steady_state             = true
  health_check_grace_period_seconds = contains(keys(local.http), each.key) ? 60 : null
  network_configuration {
    subnets          = local.task_subnets
    security_groups  = [local.task_sg]
    assign_public_ip = false
  }
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  dynamic "load_balancer" {
    for_each = contains(keys(local.http), each.key) ? [local.http[each.key].port] : []
    content {
      target_group_arn = aws_lb_target_group.http[each.key].arn
      container_name   = each.key
      container_port   = load_balancer.value
    }
  }
  lifecycle { ignore_changes = [desired_count] }
  depends_on = [terraform_data.migrations, aws_lb_listener_rule.http, aws_wafv2_web_acl_association.app]
}

resource "aws_appautoscaling_target" "http" {
  for_each           = var.image_tag == null ? toset([]) : toset(keys(local.http))
  service_namespace  = "ecs"
  scalable_dimension = "ecs:service:DesiredCount"
  resource_id        = "service/${aws_ecs_cluster.app.name}/${aws_ecs_service.app[each.key].name}"
  min_capacity       = 2
  max_capacity       = 4
}

resource "aws_appautoscaling_policy" "cpu" {
  for_each           = aws_appautoscaling_target.http
  name               = "${var.name}-${each.key}-cpu"
  policy_type        = "TargetTrackingScaling"
  service_namespace  = each.value.service_namespace
  scalable_dimension = each.value.scalable_dimension
  resource_id        = each.value.resource_id
  target_tracking_scaling_policy_configuration {
    target_value       = 55
    scale_in_cooldown  = 120
    scale_out_cooldown = 30
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}

output "api_url" { value = local.url.api }
output "portal_url" { value = local.url.portal }
output "web_url" { value = local.url.consola }
output "console_bucket" { value = aws_s3_bucket.console.id }
output "console_distribution" { value = aws_cloudfront_distribution.console.id }
