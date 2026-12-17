# Engineering & AI-Native Development Summary (`presentation/dev-info.md`)

- **Specification & Zero-Drift Contract:** `openapi.yaml` 3.1.0 is verified against live Fastify routes by `src/contract.test.ts` on every CI run.
- **Website & API (`src/server.ts`, `src/views.ts`, `public/`):** Working SSR + strict-CSP web app (`/`, `/studio`, `/@:slug`) with creator registration, AI bio, KZT products, lead capture, and UTM analytics.
- **3 Resilient External APIs (`src/integrations/`):** Gemini 2.5 Flash, Telegram Bot API, and Kaspi/Card Checkout + HMAC-SHA256 idempotent webhook — protected by explicit timeouts, exponential backoff, and circuit breakers (`src/resilience.test.ts`).
- **Skills & Managed Orchestrator:** 11 GitHub skills + 3 custom skills (`.agents/skills/`) and bounded state-graph orchestrator (`src/orchestrator/graph.ts`, `graph.test.ts`) wired to `/api/integrations/telegram/webhook`.
- **QA & Load:** Real Chromium Playwright E2E runs in CI (`tests/e2e/qazlink.spec.ts`); local concurrent benchmark measured **2,552 RPS**, **p95 51.35 ms**, **0% errors** (`docs/load-testing/REPORT.md`).
