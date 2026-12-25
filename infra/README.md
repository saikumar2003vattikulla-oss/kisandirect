# KisanDirect AWS Infrastructure (`ap-south-1`, Mumbai)

Production-ready Terraform setup deploying KisanDirect across 2 Availability Zones in Mumbai (`ap-south-1`).

## Architecture Summary
- **VPC:** `10.0.0.0/16` with 2 public subnets (`10.0.1.0/24`, `10.0.2.0/24`), 2 private app subnets (`10.0.10.0/24`, `10.0.11.0/24`), Internet Gateway, and NAT Gateway.
- **VPN Access:** Dedicated **WireGuard** `t3.micro` EC2 instance in public subnet 1, restricted to `admin_vpn_client_cidr` on UDP `51820` (and optional SSH `22`). Private instances accept SSH **only** from the VPN Security Group (never `0.0.0.0/0`).
- **Load Balancing:** Internet-facing ALB with HTTP (`80`), optional HTTPS (`443` via `acm_certificate_arn` with automatic HTTP→HTTPS redirect). Routes `/api/*`, `/actuator/*`, `/swagger-ui*`, `/v3/api-docs*` to backend port `8080` and `/` to frontend port `3000`.
- **Compute:** Launch Template + Auto Scaling Group (`min = 2`, `max = 4`, `desired = 2`) placed strictly inside the **private subnets**, checking `GET /health` (`200 OK`) on both ports.
- **Data & Containers (`data_and_ecr.tf`):**
  - **Amazon ECR:** `kisandirect-prod-backend` & `kisandirect-prod-frontend` (scan on push, AES256, keeps last 10 images).
  - **Amazon RDS PostgreSQL 16.4:** Private subnets only (`publicly_accessible = false`), encrypted `gp3`, 7-day backups, TCP `5432` strictly from app & VPN SGs.
  - **Amazon ElastiCache Redis 7.1:** Private subnets only, at-rest encrypted, TCP `6379` strictly from app SG.
  - **AWS Secrets Manager:** Auto-generates strong `DB_PASSWORD` and `JWT_SECRET` (zero hardcoded secrets) with least-privilege IAM read + ECR pull policy attached to `ec2_role`.

## Working with Terraform from Scratch

### 1. Prerequisites
Install **Terraform (>= 1.6)** and **AWS CLI v2**, then verify:
```powershell
# Windows (PowerShell)
winget install HashiCorp.Terraform
winget install Amazon.AWSCLI
terraform -version
aws --version
```

### 2. Configure AWS Credentials
Create an IAM user/role with deployment permissions (never commit keys to Git), then run:
```powershell
aws configure
# Region: ap-south-1
# Output: json
```

### 3. Prepare Your Variables File
Get your public IP (`curl https://checkip.amazonaws.com`), then create `terraform.tfvars`:
```powershell
cd infra
Copy-Item terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars and replace admin_vpn_client_cidr with "<YOUR_IP>/32"
```

### 4. Standard Terraform Commands
```powershell
# Download AWS provider plugins and initialize backend
terraform init

# Validate syntax and resource references
terraform validate

# Preview every AWS resource Terraform will create/change/destroy
terraform plan

# Provision the infrastructure in ap-south-1 (takes ~3–5 minutes for NAT + ALB)
terraform apply

# Inspect outputs (alb_dns_name, vpn_gateway_public_ip, etc.)
terraform output

# Clean up ALL AWS resources to stop billing when done testing
terraform destroy
```

## Deploying the Real Docker Containers (2-Step Flow)
1. **First Apply (`deploy_from_ecr = false`):** Creates VPC, ALB, WireGuard VPN, RDS PostgreSQL, ElastiCache Redis, Secrets Manager, and ECR repositories. The ASG starts with a lightweight `/health` stub so ALB checks go green immediately.
2. **Push Images to ECR:**
   ```powershell
   cd c:\Users\kiran\OneDrive\Desktop\FormerAPP
   .\infra\push-to-ecr.ps1 -Tag "latest"
   ```
3. **Roll Out Real App Containers:** Set `deploy_from_ecr = true` in `infra/terraform.tfvars` and run:
   ```powershell
   cd infra
   terraform apply
   ```
   The ASG triggers a rolling instance refresh, pulls both images from ECR, reads `DB_PASSWORD` + `JWT_SECRET` from Secrets Manager, and connects the backend straight to RDS + Redis!

## Notes for Next Steps
1. **Remote State:** Uncomment the `backend "s3"` block in `providers.tf` after creating an S3 bucket + DynamoDB table for team state locking.
2. **Production Hardening:** Set `db_multi_az = true`, `skip_final_snapshot = false`, `deletion_protection = true`, and add your SMS/Razorpay/Sarvam keys inside the Secrets Manager secret.
3. **Cost Reminder:** NAT Gateway, ALB, RDS, ElastiCache, and 3 EC2 instances incur hourly AWS charges—run `terraform destroy` when finished testing!
