variable "aws_region" {
  type    = string
  default = "eu-central-1"
}

variable "environment" {
  type        = string
  description = "Target environment (dev or prod)"
  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment must be dev or prod"
  }
}

variable "domain_name" {
  type        = string
  default     = "qazlink.kz"
  description = "Registered Kazakhstan .kz domain"
}

variable "eks_node_type" {
  type    = string
  default = "t3.medium"
}

variable "eks_desired_size" {
  type    = number
  default = 2
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "github_repo" {
  type    = string
  default = "LetoxBekdauletCrack/qazlink"
}
