output "alb_dns_name" {
  description = "Public DNS name of the Application Load Balancer."
  value       = aws_lb.app.dns_name
}

output "alb_url" {
  description = "Base URL to access KisanDirect through the ALB."
  value       = var.acm_certificate_arn != "" ? "https://${aws_lb.app.dns_name}" : "http://${aws_lb.app.dns_name}"
}

output "vpn_gateway_public_ip" {
  description = "Public IP address of the WireGuard VPN gateway EC2 instance."
  value       = aws_instance.vpn_gateway.public_ip
}

output "vpc_id" {
  description = "ID of the VPC."
  value       = aws_vpc.main.id
}

output "public_subnet_ids" {
  description = "IDs of the 2 public subnets."
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "IDs of the 2 private application subnets."
  value       = aws_subnet.private[*].id
}

output "autoscaling_group_name" {
  description = "Name of the application Auto Scaling Group."
  value       = aws_autoscaling_group.app.name
}

output "frontend_target_group_arn" {
  description = "ARN of the Next.js frontend Target Group (port 3000)."
  value       = aws_lb_target_group.frontend.arn
}

output "backend_target_group_arn" {
  description = "ARN of the Spring Boot backend Target Group (port 8080)."
  value       = aws_lb_target_group.backend.arn
}

output "ecr_backend_repository_url" {
  description = "ECR repository URL for the Spring Boot backend image."
  value       = aws_ecr_repository.backend.repository_url
}

output "ecr_frontend_repository_url" {
  description = "ECR repository URL for the Next.js frontend image."
  value       = aws_ecr_repository.frontend.repository_url
}

output "rds_endpoint" {
  description = "Private endpoint address of the RDS PostgreSQL database."
  value       = aws_db_instance.postgres.address
}

output "redis_endpoint" {
  description = "Private primary endpoint of the ElastiCache Redis cluster."
  value       = aws_elasticache_replication_group.redis.primary_endpoint_address
}

output "app_secrets_manager_arn" {
  description = "ARN of the AWS Secrets Manager secret storing generated DB/JWT credentials."
  value       = aws_secretsmanager_secret.app.arn
}
