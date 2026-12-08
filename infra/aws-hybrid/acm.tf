data "aws_arn" "certificate" {
  arn = var.certificate_arn
}

locals {
  tls_certificate_arn = var.certificate_arn
}

resource "terraform_data" "certificate_region" {
  lifecycle {
    precondition {
      condition     = data.aws_arn.certificate.service == "acm" && data.aws_arn.certificate.region == var.region && startswith(data.aws_arn.certificate.resource, "certificate/")
      error_message = "Indica un certificado ACM de la región que usa el balanceador."
    }
  }
}
