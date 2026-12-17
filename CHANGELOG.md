# Changelog

## [0.2.0] - 2026-12-17
- **CI/CD & Security (PR #15, `Closes #14`):** Fixed Trivy v0.36.0 SHA pin, upgraded Gitleaks v3, hardened Dockerfile (0 critical CVEs), added GHCR `publish-dev`, `promote.yml`, `ai-oncall.yml`, and issue/PR templates.
- **Website, Integrations & Telemetry (PR #16, `Closes #1`, `#2`, `#3`):** Shipped working SSR + static website (`/`, `/studio`, `/@:slug`), creator auth, 3 resilient external APIs (Gemini, Telegram, Kaspi/Card checkout + HMAC webhook), 3-signal OpenTelemetry SDK, and automated `openapi.yaml` contract parity test.
- **Playwright E2E & Load Testing (PR #17, `Closes #9`, `#10`):** Added Chromium E2E test in CI, `k6/browser` hybrid load suite, local benchmark (`2,552 RPS`, `p95 = 51.35 ms`, `0%` errors), and `docs/load-testing/REPORT.md`.
- **Orchestrator & Skills (PR #18, `Closes #6`, `#7`, `#8`):** Added bounded state-graph orchestrator (`src/orchestrator/graph.ts`), Telegram intake wiring, 3 custom skills in `.agents/skills/`, `SKILLS_INVENTORY.md`, and `FINOPS.md`.
- **Infrastructure & Observability (PR #19, `Closes #11`, `#12`, `#13`):** Added Terraform EKS/RDS/Route53/OIDC, Helm chart with HPA/PDB/TLS/PgBouncer, separated Compose & OTel LGTM stack, 5-field Prometheus alerts, and SRE runbooks/FinOps/postmortem.
