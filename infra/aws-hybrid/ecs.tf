resource "aws_ecs_cluster" "app" {
  name = var.name
}

locals {
  execution = {
    api = {
      image = "backend", command = ["dist/main.js"], port = 3400, cpu = 512, memory = 1024
      env = {
        HOST                             = "0.0.0.0"
        PORT                             = "3400"
        WEB_URL                          = local.web_url
        PUBLIC_URL                       = local.portal_url
        S3_AUTO_CREATE_BUCKET            = "false"
        AWS_REQUEST_CHECKSUM_CALCULATION = "WHEN_REQUIRED"
        DB_LECTURA_MODO                  = "solo-lectura"
        DB_LECTURA_TIMEOUT_MS            = "2000"
      }
      secrets = local.task_secrets.api
    }
    portal = {
      image   = "portal", command = [], port = 3200, cpu = 512, memory = 1024
      env     = { API_URL = local.api_url, WEB_URL = local.web_url, PORT = "3200" }
      secrets = local.task_secrets.portal
    }
    worker = {
      image = "backend", command = ["dist/worker.js"], port = null, cpu = 256, memory = 512
      env = {
        PUBLIC_URL                       = local.portal_url
        RABBITMQ_QUORUM                  = "false"
        S3_AUTO_CREATE_BUCKET            = "false"
        AWS_REQUEST_CHECKSUM_CALCULATION = "WHEN_REQUIRED"
        SIFITUR_DEMO_SINK                = tostring(!var.send_real_email)
      }
      secrets = local.task_secrets.worker
    }
    migrations = {
      image   = "backend", command = ["deploy/aws/migrar.cjs"], port = null, cpu = 256, memory = 512
      env     = {}
      secrets = local.task_secrets.migrations
    }
  }
  task_subnets = aws_subnet.app[*].id
  task_sg      = aws_security_group.tasks.id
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
        subnets = local.task_subnets, securityGroups = [local.task_sg], assignPublicIp = "ENABLED"
      } })
    }
  }
  depends_on = [aws_route_table_association.app, aws_vpc_security_group_egress_rule.tasks, aws_iam_role_policy.secrets, aws_iam_role_policy_attachment.execution]
}

resource "aws_ecs_service" "app" {
  for_each                          = var.image_tag == null ? toset([]) : toset(["api", "portal", "worker"])
  name                              = each.key
  cluster                           = aws_ecs_cluster.app.id
  task_definition                   = aws_ecs_task_definition.app[each.key].arn
  launch_type                       = "FARGATE"
  platform_version                  = "LATEST"
  desired_count                     = 1
  availability_zone_rebalancing     = "ENABLED"
  wait_for_steady_state             = true
  health_check_grace_period_seconds = contains(keys(local.app_ports), each.key) ? 60 : null
  network_configuration {
    subnets          = local.task_subnets
    security_groups  = [local.task_sg]
    assign_public_ip = true
  }
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  dynamic "load_balancer" {
    for_each = contains(keys(local.app_ports), each.key) ? [local.app_ports[each.key]] : []
    content {
      target_group_arn = aws_lb_target_group.app[each.key].arn
      container_name   = each.key
      container_port   = load_balancer.value
    }
  }
  lifecycle { ignore_changes = [desired_count] }
  depends_on = [terraform_data.migrations, aws_lb_listener_rule.app, aws_vpc_security_group_egress_rule.tasks]
}

resource "aws_appautoscaling_target" "http" {
  for_each           = var.image_tag == null ? toset([]) : toset(keys(local.app_ports))
  service_namespace  = "ecs"
  scalable_dimension = "ecs:service:DesiredCount"
  resource_id        = "service/${aws_ecs_cluster.app.name}/${aws_ecs_service.app[each.key].name}"
  min_capacity       = 1
  max_capacity       = 2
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
