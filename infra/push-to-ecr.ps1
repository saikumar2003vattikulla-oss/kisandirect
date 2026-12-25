# Builds and pushes KisanDirect backend & frontend images to Amazon ECR (ap-south-1).
# Usage (from project root or infra/):
#   .\infra\push-to-ecr.ps1 -Tag "latest"

param(
    [string]$Region = "ap-south-1",
    [string]$Tag = "latest"
)

$ErrorActionPreference = "Stop"
$InfraDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $InfraDir

Push-Location $InfraDir
$BackendRepo  = (terraform output -raw ecr_backend_repository_url).Trim()
$FrontendRepo = (terraform output -raw ecr_frontend_repository_url).Trim()
Pop-Location

$Registry = $BackendRepo.Split("/")[0]
Write-Host "Logging into ECR registry: $Registry"
aws ecr get-login-password --region $Region | docker login --username AWS --password-stdin $Registry

Write-Host "Building & pushing backend image -> ${BackendRepo}:${Tag}"
docker build -t "${BackendRepo}:${Tag}" "$RootDir\backend"
docker push "${BackendRepo}:${Tag}"

Write-Host "Building & pushing frontend image (using same-origin /api/v1 via ALB) -> ${FrontendRepo}:${Tag}"
docker build --build-arg "NEXT_PUBLIC_API_BASE_URL=/api/v1" -t "${FrontendRepo}:${Tag}" "$RootDir\frontend"
docker push "${FrontendRepo}:${Tag}"

Write-Host ""
Write-Host "Done! Next steps:"
Write-Host "  1. Set deploy_from_ecr = true (and image_tag = `"$Tag`") in infra\terraform.tfvars"
Write-Host "  2. Run: cd infra; terraform apply"
Write-Host "  3. ASG rolling instance refresh will launch the real containers automatically!"
