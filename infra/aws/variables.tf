terraform {
  required_version = "~> 1.12"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.0" }
    random = { source = "hashicorp/random", version = "~> 3.7" }
  }
  backend "s3" {}
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "name" {
  type    = string
  default = "sifitur-evaluacion"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,19}$", var.name))
    error_message = "Usa entre 3 y 20 caracteres para el nombre AWS."
  }
}

variable "domain" {
  type        = string
  description = "Ejemplo: evaluacion.sifitur.example.org. Requiere control del DNS."
  validation {
    condition     = can(regex("^evaluacion[.]([a-z0-9]([a-z0-9-]*[a-z0-9])?[.])+[a-z]{2,}$", var.domain))
    error_message = "Usa un dominio DNS que empiece con evaluacion."
  }
}

variable "zone_id" {
  type        = string
  description = "ID de una zona pública existente en Route 53 que administra el dominio."
}

variable "external_secret_arn" {
  type        = string
  description = "ARN del secreto JSON de SIFITUR en la región de despliegue."
}

variable "image_tag" {
  type        = string
  default     = null
  description = "SHA de Git publicado en ECR. Null omite los servicios ECS."
  validation {
    condition     = var.image_tag == null ? true : can(regex("^[a-f0-9]{40}$", var.image_tag))
    error_message = "Usa el SHA completo del commit como etiqueta."
  }
}

variable "send_real_email" {
  type        = bool
  default     = false
  description = "Activa Resend con el remitente verificado. El entorno de evaluación simula correo por defecto."
}

provider "aws" {
  region = var.region
  default_tags { tags = { Project = var.name, Environment = "evaluation" } }
}

provider "aws" {
  alias  = "edge"
  region = "us-east-1"
  default_tags { tags = { Project = var.name, Environment = "evaluation" } }
}

data "aws_availability_zones" "available" {
  state = "available"
  filter {
    name   = "zone-type"
    values = ["availability-zone"]
  }
}

locals {
  zones = {
    for i, zone in slice(data.aws_availability_zones.available.names, 0, 3) : tostring(i) => zone
  }
  zones_app = { for i, zone in local.zones : i => zone if tonumber(i) < 2 }
  host      = { for service in ["api", "portal", "consola"] : service => "${service}.${var.domain}" }
  url       = { for service, host in local.host : service => "https://${host}" }
}
