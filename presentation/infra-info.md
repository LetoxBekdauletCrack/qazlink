# Infrastructure & Observability Summary (`presentation/infra-info.md`)

- **IaC & Kubernetes:** `infra/terraform/` provisions AWS VPC, ECR, EKS (Spot `dev` / On-Demand `prod`), RDS PostgreSQL 16, Secrets Manager, Route53, and keyless GitHub Actions OIDC. `infra/helm/qazlink/` adds probes, non-root `securityContext`, HPA, PDB, TLS Ingress, and PgBouncer.
- **Separated Environments & CI/CD:** `ci.yml` runs lint, unit/contract tests, Playwright Chromium E2E, Gitleaks, Trivy CRITICAL CVE gate (`0` criticals), container smoke test, and GHCR push (`dev-<sha>`). `promote.yml` promotes manually to `production`.
- **3-Signal OTel & Actionable Alerting:** `src/telemetry.ts` exports Traces, Metrics, and OTLP Logs tagged with `environment` & `version`. `observability/` runs an isolated OTel Collector + Prometheus + Alertmanager + Tempo + Loki + Grafana stack with 5-field alerts (`service`, `environment`, `deployed_version`, `owner`, `dashboard_url`) wired to `.github/workflows/ai-oncall.yml`.
- **Pending Live Cloud Execution:** Apply Terraform to your AWS account + `.kz` domain and record live 1K–100K k6 results + chaos drill screenshots.
