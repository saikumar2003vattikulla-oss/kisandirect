variable "project_name" {
  description = "Project prefix used for naming AWS resources."
  type        = string
  default     = "kisandirect"
}

variable "environment" {
  description = "Deployment environment label (e.g., prod, staging)."
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "AWS region to deploy into (Mumbai)."
  type        = string
  default     = "ap-south-1"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC."
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "CIDR blocks for the 2 public subnets across 2 Availability Zones."
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]

  validation {
    condition     = length(var.public_subnet_cidrs) == 2
    error_message = "Provide exactly 2 public subnet CIDRs."
  }
}

variable "private_subnet_cidrs" {
  description = "CIDR blocks for the 2 private app subnets across 2 Availability Zones."
  type        = list(string)
  default     = ["10.0.10.0/24", "10.0.11.0/24"]

  validation {
    condition     = length(var.private_subnet_cidrs) == 2
    error_message = "Provide exactly 2 private subnet CIDRs."
  }
}

variable "admin_vpn_client_cidr" {
  description = "Your static admin public IP CIDR allowed to reach the WireGuard VPN gateway (e.g., \"203.0.113.25/32\"). Never use 0.0.0.0/0 in production."
  type        = string

  validation {
    condition     = can(cidrhost(var.admin_vpn_client_cidr, 0)) && var.admin_vpn_client_cidr != "0.0.0.0/0"
    error_message = "admin_vpn_client_cidr must be a valid specific IPv4 CIDR (not 0.0.0.0/0)."
  }
}

variable "wireguard_port" {
  description = "UDP port used by the WireGuard VPN gateway."
  type        = number
  default     = 51820
}

variable "vpn_instance_type" {
  description = "EC2 instance type for the WireGuard VPN gateway."
  type        = string
  default     = "t3.micro"
}

variable "app_instance_type" {
  description = "EC2 instance type for private application servers."
  type        = string
  default     = "t3.small"
}

variable "app_port" {
  description = "Primary HTTP port served by the Next.js frontend container (matches Dockerfile EXPOSE 3000)."
  type        = number
  default     = 3000
}

variable "api_port" {
  description = "HTTP port served by the Spring Boot backend container (matches Dockerfile EXPOSE 8080)."
  type        = number
  default     = 8080
}

variable "asg_min_size" {
  description = "Minimum number of app instances in the Auto Scaling Group."
  type        = number
  default     = 2
}

variable "asg_max_size" {
  description = "Maximum number of app instances in the Auto Scaling Group."
  type        = number
  default     = 4
}

variable "asg_desired_capacity" {
  description = "Desired number of app instances in the Auto Scaling Group."
  type        = number
  default     = 2
}

variable "acm_certificate_arn" {
  description = "Optional ACM certificate ARN in ap-south-1 to enable HTTPS (443) and redirect HTTP (80) -> HTTPS."
  type        = string
  default     = ""
}

variable "ec2_key_pair_name" {
  description = "Optional existing EC2 Key Pair name for SSH access via the WireGuard VPN. Leave empty to use AWS SSM Session Manager."
  type        = string
  default     = ""
}

# ---------------------------------------------------------------------------
# Database (RDS PostgreSQL + PostGIS), Cache (ElastiCache Redis), ECR
# ---------------------------------------------------------------------------
variable "db_name" {
  description = "Initial PostgreSQL database name."
  type        = string
  default     = "kisandirect"
}

variable "db_username" {
  description = "Master username for RDS PostgreSQL."
  type        = string
  default     = "kisandirect_admin"
}

variable "db_instance_class" {
  description = "RDS instance class (use db.t3.micro for low-cost testing, db.t3.small/medium for production)."
  type        = string
  default     = "db.t3.micro"
}

variable "db_allocated_storage_gb" {
  description = "Initial gp3 storage size in GB for RDS PostgreSQL."
  type        = number
  default     = 20
}

variable "db_multi_az" {
  description = "Enable Multi-AZ high availability for RDS (recommended for production, doubles RDS cost)."
  type        = bool
  default     = false
}

variable "redis_node_type" {
  description = "ElastiCache Redis node type."
  type        = string
  default     = "cache.t3.micro"
}

variable "deploy_from_ecr" {
  description = "Set true AFTER pushing backend & frontend images to ECR to launch real containers instead of the temporary /health stub."
  type        = bool
  default     = false
}

variable "image_tag" {
  description = "Docker image tag in ECR to deploy onto the ASG instances."
  type        = string
  default     = "latest"
}

variable "enable_mock_otp" {
  description = "Keep false in production once real SMS provider credentials are wired in Secrets Manager."
  type        = bool
  default     = false
}
