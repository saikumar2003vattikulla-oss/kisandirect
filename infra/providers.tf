terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.70"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # Recommended for team/production use: store state remotely in S3 with DynamoDB locking.
  # Uncomment and replace placeholders after creating the bucket and lock table.
  # backend "s3" {
  #   bucket         = "REPLACE_WITH_YOUR_TF_STATE_BUCKET"
  #   key            = "kisandirect/prod/terraform.tfstate"
  #   region         = "ap-south-1"
  #   dynamodb_table = "REPLACE_WITH_YOUR_TF_LOCK_TABLE"
  #   encrypt        = true
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}
