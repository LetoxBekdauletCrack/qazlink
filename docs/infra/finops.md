# Cloud FinOps Breakdown (AWS ECR + EKS + RDS + Route53)

| Component | Idle / Dev Baseline (Monthly USD) | Production Baseline (Monthly USD) | 100K Peak Load Burst (Monthly Est.) | Optimization Strategy |
|---|---:|---:|---:|---|
| EKS Control Plane | \$73.00 | \$73.00 | \$73.00 | Shared cluster with `dev` & `prod` namespaces cuts control-plane cost in half |
| Worker Nodes (`t3.small` SPOT / `t3.medium` ON_DEMAND) | \$11.00 (1x SPOT) | \$60.00 (2x On-Demand) | \$240.00 (HPA up to 8 nodes) | `dev` uses EC2 Spot (`capacity_type = "SPOT"`); HPA scales back down after spikes |
| RDS PostgreSQL 16 (`db.t4g.micro` / `small`) | \$13.00 | \$26.00 | \$26.00 | PgBouncer transaction pooling avoids upgrading RDS tier for 10K–100K connections |
| ECR + S3 Terraform State + Route53 | \$2.50 | \$3.50 | \$5.00 | Lifecycle policy keeps last 15 image tags |
| **Total Estimated Monthly** | **\$99.50** | **\$162.50** | **\$344.00** | **AWS Budgets alert at \$100 / \$200** |
