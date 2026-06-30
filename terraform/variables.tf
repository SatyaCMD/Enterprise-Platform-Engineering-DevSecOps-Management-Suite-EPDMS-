variable "aws_region" {
  description = "Target AWS deployment region"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Target environment stage"
  type        = string
  default     = "prod"
}

variable "db_password" {
  description = "Database master administrator password"
  type        = string
  default     = "secret_db_password_123"
  sensitive   = true
}
