data "aws_partition" "current" {}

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
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "secrets" {
  name = "read-hybrid-secrets"
  role = aws_iam_role.execution.name
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = var.external_secret_arn
    }]
  })
}

locals {
  object_keys = ["S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY", "S3_SECRET_KEY"]
  secret_keys = {
    api        = concat(local.object_keys, ["DATABASE_URL", "DB_LECTURA_URL", "REDIS_URL", "JWT_SECRET"])
    portal     = []
    worker     = concat(local.object_keys, ["DATABASE_URL", "AMQP_URL", "JWT_SECRET"], var.send_real_email ? ["RESEND_API_KEY", "EMAIL_FROM"] : [])
    migrations = ["DATABASE_URL", "ADMIN_PASSWORD"]
  }
  task_secrets = {
    for component, keys in local.secret_keys : component => {
      for key in keys : key => "${var.external_secret_arn}:${key}::"
    }
  }
}
