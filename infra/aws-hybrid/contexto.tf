terraform {
  required_version = "~> 1.12"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  backend "s3" {}
}

variable "region" {
  type    = string
  default = "us-east-2"
}

variable "name" {
  type    = string
  default = "sifitur-hibrido"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,19}$", var.name))
    error_message = "El nombre AWS debe tener entre 3 y 20 caracteres."
  }
}

variable "domain" {
  type = string
  validation {
    condition     = can(regex("^evaluacion[.]([a-z0-9]([a-z0-9-]*[a-z0-9])?[.])+[a-z]{2,}$", var.domain))
    error_message = "Usa un dominio DNS que empiece con evaluacion."
  }
}

variable "console_url" {
  type = string
  validation {
    condition     = can(regex("^https://[a-z0-9.-]+$", var.console_url))
    error_message = "Indica el origen HTTPS de Cloudflare Pages sin barra ni ruta."
  }
}

variable "external_secret_arn" {
  type        = string
  description = "Secreto JSON de SIFITUR cargado por el operador en la región."
}

variable "certificate_arn" {
  type        = string
  description = "Certificado ACM regional emitido para la API y el portal."
}

variable "image_tag" {
  type    = string
  default = null
  validation {
    condition     = var.image_tag == null ? true : can(regex("^[a-f0-9]{40}$", var.image_tag))
    error_message = "Usa el SHA completo del commit publicado en ECR."
  }
}

variable "send_real_email" {
  type    = bool
  default = false
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { Project = var.name, Environment = "evaluation" }
  }
}

locals {
  app_ports  = { api = 3400, portal = 3200 }
  app_hosts  = { for service in keys(local.app_ports) : service => "${service}.${var.domain}" }
  api_url    = "https://${local.app_hosts.api}"
  portal_url = "https://${local.app_hosts.portal}"
  web_url    = var.console_url
}

output "api_url" {
  value = local.api_url
}

output "portal_url" {
  value = local.portal_url
}

output "web_url" {
  value = local.web_url
}
