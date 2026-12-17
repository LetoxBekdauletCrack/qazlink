# AI Agent FinOps Log (`$/feature`)

Pricing model tracked in `src/orchestrator/graph.ts` (`$0.003` per 1K blended tokens).

| Feature / Issue | Source | Retries | Tokens Used | Cost (`$/feature`) | Outcome |
|---|---|---:|---:|---:|---|
| `#14` CI Trivy/Gitleaks/GHCR/Templates | Engineering PR #15 | 2 | ~18,400 | \$0.055 | Merged (`4acce58`) |
| `#1`, `#2`, `#3` Website + 3 APIs + OTel + OpenAPI | Engineering PR #16 | 1 | ~31,200 | \$0.094 | Merged (`6a91c1c`) |
| `#9`, `#10` Playwright E2E + k6/browser Load Suite | Engineering PR #17 | 1 | ~16,800 | \$0.050 | Merged (`3e390d2`) |
| `#6`, `#7`, `#8` Orchestrator + Custom Skills + Telegram | Engineering PR #18 | 0 | ~14,500 | \$0.044 | Verified |
