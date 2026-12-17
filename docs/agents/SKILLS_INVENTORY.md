# Skills Inventory

## 10+ Open-Source GitHub Skills
| # | Skill | Source URL | Purpose | Evidence in Repo |
|---|---|---|---|---|
| 1 | `gstack /office-hours` | https://github.com/garrytan/gstack | Wedge & problem framing review | `docs/product/office-hours.md` |
| 2 | `gstack /plan-ceo-review` | https://github.com/garrytan/gstack | Scope trimming & 10-star workflow | `docs/product/ceo-review.md` |
| 3 | `gstack /plan-design-review` | https://github.com/garrytan/gstack | UX friction & mobile-first audit | `docs/product/design-review.md` |
| 4 | `gstack /plan-eng-review` | https://github.com/garrytan/gstack | Failure modes & data flow check | `docs/product/eng-review.md` |
| 5 | `playwright-skill` | https://github.com/microsoft/playwright | Headless browser E2E automation | `tests/e2e/qazlink.spec.ts` |
| 6 | `grafana/xk6-subcommand-agent` | https://github.com/grafana/xk6-subcommand-agent | Browser-to-k6 load script generation | `load-testing/k6/browser-users.js` |
| 7 | `owasp-security-audit` | https://github.com/OWASP/CheatSheetSeries | CSP, HMAC timingSafeEqual, input validation | `src/server.ts`, `src/integrations/payments.ts` |
| 8 | `trivy-container-scan` | https://github.com/aquasecurity/trivy-action | Container CVE gate (zero CRITICAL) | `.github/workflows/ci.yml`, `Dockerfile` |
| 9 | `gitleaks-secret-guard` | https://github.com/gitleaks/gitleaks-action | Secret leak prevention in git history | `.github/workflows/ci.yml` |
| 10 | `opentelemetry-js-instrumentation` | https://github.com/open-telemetry/opentelemetry-js | 3-signal traces, metrics, OTLP logs | `src/telemetry.ts` |
| 11 | `terraform-eks-best-practices` | https://github.com/hashicorp/terraform-provider-aws | Zero-ClickOps VPC/ECR/EKS/RDS IaC | `infra/terraform/` |

## 3 Custom Team Skills (`.agents/skills/`)
1. [openapi-drift-auditor](../../.agents/skills/openapi-drift-auditor/SKILL.md) — enforced by `src/contract.test.ts`.
2. [domain-invariants-reviewer](../../.agents/skills/domain-invariants-reviewer/SKILL.md) — enforces webhook HMAC, idempotency, HTTPS links, and store parity.
3. [otel-incident-triage](../../.agents/skills/otel-incident-triage/SKILL.md) — guides `.github/workflows/ai-oncall.yml`.
