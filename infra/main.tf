locals {
  name_prefix = "${var.project_name}-${var.environment}"
  use_https   = var.acm_certificate_arn != ""
}

# ---------------------------------------------------------------------------
# Data Sources: Availability Zones & Latest Amazon Linux 2023 AMI
# ---------------------------------------------------------------------------
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

# ---------------------------------------------------------------------------
# 1. VPC, Subnets (2 AZs), Internet Gateway, NAT Gateway, Route Tables
# ---------------------------------------------------------------------------
resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {
    Name = "${local.name_prefix}-vpc"
  }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "${local.name_prefix}-igw"
  }
}

resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.public_subnet_cidrs[count.index]
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true

  tags = {
    Name = "${local.name_prefix}-public-${count.index + 1}"
    Tier = "public"
  }
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = var.private_subnet_cidrs[count.index]
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "${local.name_prefix}-private-${count.index + 1}"
    Tier = "private"
  }
}

resource "aws_eip" "nat" {
  domain = "vpc"

  tags = {
    Name = "${local.name_prefix}-nat-eip"
  }

  depends_on = [aws_internet_gateway.igw]
}

resource "aws_nat_gateway" "nat" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public[0].id

  tags = {
    Name = "${local.name_prefix}-nat-gw"
  }

  depends_on = [aws_internet_gateway.igw]
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = {
    Name = "${local.name_prefix}-public-rt"
  }
}

resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.nat.id
  }

  tags = {
    Name = "${local.name_prefix}-private-rt"
  }
}

resource "aws_route_table_association" "private" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}

# ---------------------------------------------------------------------------
# 2. Least-Privilege Security Groups
# ---------------------------------------------------------------------------
resource "aws_security_group" "alb" {
  name        = "${local.name_prefix}-alb-sg"
  description = "Allow public HTTP/HTTPS traffic into the Application Load Balancer"
  vpc_id      = aws_vpc.main.id

  ingress {
    description = "HTTP from internet"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS from internet"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow outbound traffic to targets"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.name_prefix}-alb-sg"
  }
}

resource "aws_security_group" "vpn" {
  name        = "${local.name_prefix}-vpn-sg"
  description = "WireGuard VPN gateway restricted strictly to admin_vpn_client_cidr"
  vpc_id      = aws_vpc.main.id

  ingress {
    description = "WireGuard UDP from admin IP only"
    from_port   = var.wireguard_port
    to_port     = var.wireguard_port
    protocol    = "udp"
    cidr_blocks = [var.admin_vpn_client_cidr]
  }

  ingress {
    description = "SSH from admin IP only (optional bootstrap; prefer WireGuard/SSM)"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_vpn_client_cidr]
  }

  egress {
    description = "Allow outbound forwarding to private subnets and updates"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.name_prefix}-vpn-sg"
  }
}

resource "aws_security_group" "app" {
  name        = "${local.name_prefix}-app-sg"
  description = "Private app instances: HTTP only from ALB SG, SSH only from VPN SG"
  vpc_id      = aws_vpc.main.id

  ingress {
    description     = "Frontend HTTP from ALB Security Group only"
    from_port       = var.app_port
    to_port         = var.app_port
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  ingress {
    description     = "Backend API HTTP from ALB Security Group only"
    from_port       = var.api_port
    to_port         = var.api_port
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  ingress {
    description     = "SSH strictly from WireGuard VPN Security Group (never 0.0.0.0/0)"
    from_port       = 22
    to_port         = 22
    protocol        = "tcp"
    security_groups = [aws_security_group.vpn.id]
  }

  egress {
    description = "Allow outbound via NAT Gateway for image pulls, AWS APIs, and updates"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${local.name_prefix}-app-sg"
  }
}

# ---------------------------------------------------------------------------
# 3. IAM Instance Profile (SSM Session Manager + Read Secrets/SSM Params later)
# ---------------------------------------------------------------------------
resource "aws_iam_role" "ec2_role" {
  name = "${local.name_prefix}-ec2-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action    = "sts:AssumeRole"
        Effect    = "Allow"
        Principal = { Service = "ec2.amazonaws.com" }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "ssm_core" {
  role       = aws_iam_role.ec2_role.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

# Placeholder: attach a least-privilege policy granting read access to your
# Secrets Manager secret(s) or SSM Parameter Store paths (DB password, JWT secret,
# Razorpay keys, Sarvam AI key, SMS provider key).
# resource "aws_iam_role_policy" "app_secrets" { ... }

resource "aws_iam_instance_profile" "ec2_profile" {
  name = "${local.name_prefix}-ec2-profile"
  role = aws_iam_role.ec2_role.name
}

# ---------------------------------------------------------------------------
# 4. WireGuard VPN Gateway EC2 (Public Subnet)
# ---------------------------------------------------------------------------
resource "aws_instance" "vpn_gateway" {
  ami                         = data.aws_ami.al2023.id
  instance_type               = var.vpn_instance_type
  subnet_id                   = aws_subnet.public[0].id
  vpc_security_group_ids      = [aws_security_group.vpn.id]
  associate_public_ip_address = true
  source_dest_check           = false # Required for VPN packet forwarding
  key_name                    = var.ec2_key_pair_name != "" ? var.ec2_key_pair_name : null
  iam_instance_profile        = aws_iam_instance_profile.ec2_profile.name

  metadata_options {
    http_tokens   = "required" # Enforce IMDSv2
    http_endpoint = "enabled"
  }

  root_block_device {
    volume_size = 16
    volume_type = "gp3"
    encrypted   = true
  }

  user_data = <<-EOF
    #!/bin/bash
    set -euo pipefail
    dnf update -y
    dnf install -y wireguard-tools iptables-services

    # Enable IPv4 forwarding for VPN routing into private subnets (10.0.0.0/16)
    echo "net.ipv4.ip_forward = 1" > /etc/sysctl.d/99-wireguard.conf
    sysctl --system

    mkdir -p /etc/wireguard
    chmod 700 /etc/wireguard

    # Generate server keys on first boot (never hardcoded in Terraform state)
    wg genkey | tee /etc/wireguard/server_private.key | wg pubkey > /etc/wireguard/server_public.key
    chmod 600 /etc/wireguard/server_private.key

    # NOTE: Store peer public keys in AWS SSM Parameter Store / Secrets Manager
    # and add [Peer] sections to /etc/wireguard/wg0.conf, then run:
    #   systemctl enable --now wg-quick@wg0
    SERVER_PRIV=$(cat /etc/wireguard/server_private.key)
    PRIMARY_IF=$(ip route | awk '/default/ {print $5; exit}')
    cat > /etc/wireguard/wg0.conf <<WGCONF
    [Interface]
    Address = 10.8.0.1/24
    ListenPort = ${var.wireguard_port}
    PrivateKey = $SERVER_PRIV
    PostUp   = iptables -A FORWARD -i wg0 -j ACCEPT; iptables -t nat -A POSTROUTING -o $PRIMARY_IF -j MASQUERADE
    PostDown = iptables -D FORWARD -i wg0 -j ACCEPT; iptables -t nat -D POSTROUTING -o $PRIMARY_IF -j MASQUERADE
    WGCONF
    chmod 600 /etc/wireguard/wg0.conf
    systemctl enable --now wg-quick@wg0 || true
  EOF

  tags = {
    Name = "${local.name_prefix}-wireguard-vpn"
  }
}

# ---------------------------------------------------------------------------
# 5. Application Load Balancer, Target Groups & Listeners
# ---------------------------------------------------------------------------
resource "aws_lb" "app" {
  name               = "${local.name_prefix}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id

  enable_deletion_protection = false

  tags = {
    Name = "${local.name_prefix}-alb"
  }
}

# Primary Target Group: Next.js Frontend (port 3000, /health -> 200 OK)
resource "aws_lb_target_group" "frontend" {
  name     = "${local.name_prefix}-fe-tg"
  port     = var.app_port
  protocol = "HTTP"
  vpc_id   = aws_vpc.main.id

  health_check {
    enabled             = true
    path                = "/health"
    port                = tostring(var.app_port)
    protocol            = "HTTP"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    timeout             = 5
    interval            = 30
    matcher             = "200"
  }

  tags = {
    Name = "${local.name_prefix}-fe-tg"
  }
}

# Secondary Target Group: Spring Boot Backend API (port 8080, /health -> 200 OK)
resource "aws_lb_target_group" "backend" {
  name     = "${local.name_prefix}-be-tg"
  port     = var.api_port
  protocol = "HTTP"
  vpc_id   = aws_vpc.main.id

  health_check {
    enabled             = true
    path                = "/health"
    port                = tostring(var.api_port)
    protocol            = "HTTP"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    timeout             = 5
    interval            = 30
    matcher             = "200"
  }

  tags = {
    Name = "${local.name_prefix}-be-tg"
  }
}

# HTTP (80) Listener: forwards to frontend when no ACM cert, redirects to HTTPS when provided
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.app.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = local.use_https ? "redirect" : "forward"
    target_group_arn = local.use_https ? null : aws_lb_target_group.frontend.arn

    dynamic "redirect" {
      for_each = local.use_https ? [1] : []
      content {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
  }
}

# Route /api/* and /actuator/* to Spring Boot backend when HTTP-only
resource "aws_lb_listener_rule" "http_api" {
  count        = local.use_https ? 0 : 1
  listener_arn = aws_lb_listener.http.arn
  priority     = 10

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.backend.arn
  }

  condition {
    path_pattern {
      values = ["/api/*", "/actuator/*", "/swagger-ui*", "/v3/api-docs*"]
    }
  }
}

# Optional HTTPS (443) Listener (enabled automatically when acm_certificate_arn is set)
resource "aws_lb_listener" "https" {
  count             = local.use_https ? 1 : 0
  load_balancer_arn = aws_lb.app.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.acm_certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.frontend.arn
  }
}

resource "aws_lb_listener_rule" "https_api" {
  count        = local.use_https ? 1 : 0
  listener_arn = aws_lb_listener.https[0].arn
  priority     = 10

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.backend.arn
  }

  condition {
    path_pattern {
      values = ["/api/*", "/actuator/*", "/swagger-ui*", "/v3/api-docs*"]
    }
  }
}

# ---------------------------------------------------------------------------
# 6. Launch Template & Auto Scaling Group (Private Subnets Only)
# ---------------------------------------------------------------------------
resource "aws_launch_template" "app" {
  name_prefix   = "${local.name_prefix}-app-"
  image_id      = data.aws_ami.al2023.id
  instance_type = var.app_instance_type
  key_name      = var.ec2_key_pair_name != "" ? var.ec2_key_pair_name : null

  vpc_security_group_ids = [aws_security_group.app.id]

  iam_instance_profile {
    name = aws_iam_instance_profile.ec2_profile.name
  }

  metadata_options {
    http_tokens   = "required" # Enforce IMDSv2
    http_endpoint = "enabled"
  }

  block_device_mappings {
    device_name = "/dev/xvda"
    ebs {
      volume_size           = 30
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }

  # Bootstrap script prepares Docker and either:
  #   - deploy_from_ecr = true  -> pulls real backend & frontend images from ECR + reads secrets from Secrets Manager
  #   - deploy_from_ecr = false -> runs lightweight /health stub until you push images to ECR
  user_data = base64encode(<<-EOF
    #!/bin/bash
    set -euo pipefail
    dnf update -y
    dnf install -y docker jq
    systemctl enable --now docker
    usermod -aG docker ec2-user

    if [ "${var.deploy_from_ecr}" = "true" ]; then
      SECRET_JSON=$(aws secretsmanager get-secret-value \
        --region ${var.aws_region} \
        --secret-id "${aws_secretsmanager_secret.app.arn}" \
        --query SecretString --output text)

      DB_USER=$(echo "$SECRET_JSON" | jq -r '.DB_USERNAME')
      DB_PASS=$(echo "$SECRET_JSON" | jq -r '.DB_PASSWORD')
      DB_NAME=$(echo "$SECRET_JSON" | jq -r '.DB_NAME')
      JWT_SEC=$(echo "$SECRET_JSON" | jq -r '.JWT_SECRET')

      REGISTRY=$(echo "${aws_ecr_repository.backend.repository_url}" | cut -d'/' -f1)
      aws ecr get-login-password --region ${var.aws_region} | docker login --username AWS --password-stdin "$REGISTRY"

      docker pull "${aws_ecr_repository.backend.repository_url}:${var.image_tag}"
      docker pull "${aws_ecr_repository.frontend.repository_url}:${var.image_tag}"

      docker run -d --name kisandirect-backend --restart unless-stopped \
        -p ${var.api_port}:8080 \
        -e DB_URL="jdbc:postgresql://${aws_db_instance.postgres.address}:5432/$DB_NAME" \
        -e DB_USERNAME="$DB_USER" \
        -e DB_PASSWORD="$DB_PASS" \
        -e REDIS_HOST="${aws_elasticache_replication_group.redis.primary_endpoint_address}" \
        -e REDIS_PORT=6379 \
        -e JWT_SECRET="$JWT_SEC" \
        -e ENABLE_MOCK_OTP="${var.enable_mock_otp}" \
        -e CORS_ALLOWED_ORIGINS="http://${aws_lb.app.dns_name},https://${aws_lb.app.dns_name}" \
        "${aws_ecr_repository.backend.repository_url}:${var.image_tag}"

      docker run -d --name kisandirect-frontend --restart unless-stopped \
        -p ${var.app_port}:3000 \
        -e NEXT_PUBLIC_API_BASE_URL="/api/v1" \
        "${aws_ecr_repository.frontend.repository_url}:${var.image_tag}"
    else
      # Temporary placeholder /health responders so the initial ASG passes ALB health checks
      # cleanly on first terraform apply before your container images are pushed to ECR:
      cat > /usr/local/bin/health_stub.py <<PYEOF
    from http.server import BaseHTTPRequestHandler, HTTPServer
    import json, threading
    class H(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"status": "ok", "note": "push images to ECR and set deploy_from_ecr=true"}).encode())
        def log_message(self, *args): pass
    def serve(port): HTTPServer(("0.0.0.0", port), H).serve_forever()
    t = threading.Thread(target=serve, args=(${var.api_port},), daemon=True)
    t.start()
    serve(${var.app_port})
    PYEOF
      nohup python3 /usr/local/bin/health_stub.py >/var/log/health_stub.log 2>&1 &
    fi
  EOF
  )

  tag_specifications {
    resource_type = "instance"
    tags = {
      Name = "${local.name_prefix}-app"
    }
  }
}

resource "aws_autoscaling_group" "app" {
  name                      = "${local.name_prefix}-asg"
  min_size                  = var.asg_min_size
  max_size                  = var.asg_max_size
  desired_capacity          = var.asg_desired_capacity
  vpc_zone_identifier       = aws_subnet.private[*].id # Strictly private subnets
  target_group_arns         = [aws_lb_target_group.frontend.arn, aws_lb_target_group.backend.arn]
  health_check_type         = "ELB"
  health_check_grace_period = 180

  launch_template {
    id      = aws_launch_template.app.id
    version = "$Latest"
  }

  instance_refresh {
    strategy = "Rolling"
    preferences {
      min_healthy_percentage = 50
    }
  }

  tag {
    key                 = "Name"
    value               = "${local.name_prefix}-app"
    propagate_at_launch = true
  }
}
