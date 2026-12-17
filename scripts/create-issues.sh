#!/usr/bin/env bash
# Run once inside your cloned GitHub repo: gh auth login && bash scripts/create-issues.sh
set -e
for l in product spec feature bug ai-agent skills e2e-test integration-test load-test infra security phone-triggered docs; do gh label create "$l" --force >/dev/null; done
i() { gh issue create --title "$1" --label "$2" --body "$3"; }
i "Spec: PRD, architecture, data model, OpenAPI" "spec" "docs/specs/*, openapi.yaml"
i "Feature: creator pages, links, tracked redirects" "feature" "Core slice from src/"
i "Feature: payment webhook with HMAC and idempotency" "feature,security" "src/server.ts"
i "Product: gstack reviews and Mom Test script/log/synthesis" "product" "docs/product/*"
i "Product: unit economics and growth loop" "product" "docs/product/unit-economics.md"
i "Integration: Telegram bot (text and voice to orchestrator)" "ai-agent,phone-triggered" "Whisper/Gemini speech-to-text"
i "Agent: orchestrator graph, budgets, run logs" "ai-agent" "docs/agents/*"
i "Skills: 10 GitHub skills inventory and 2-3 custom skills" "skills" "docs/agents/SKILLS_INVENTORY.md, .agents/skills/"
i "E2E: Playwright tests for the main flow" "e2e-test" "tests/e2e"
i "Load: k6 suite and REPORT.md for 1K to 100K" "load-test" "load-testing/"
i "Infra: Terraform, EKS, Helm, TLS, ingress, domain" "infra" "infra/"
i "Infra: OpenTelemetry, alerts, AI on-call responder" "infra" "docs/infra/"
i "Infra: backup restore drill, chaos game day, postmortem, runbooks, FinOps" "infra" "docs/infra/*"
