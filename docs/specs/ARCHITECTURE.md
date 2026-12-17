# QazLink — System Architecture

```mermaid
flowchart LR
    Users["Creators & Visitors (Browser / Mobile)"] --> Ingress["NGINX Ingress + TLS (cert-manager)"]
    Ingress --> App["Fastify SSR + API Pods (HPA 2..10)"]
    App --> Cache["In-Memory TTL Read Cache (15s, write-invalidated)"]
    Cache --> PgBouncer["PgBouncer Connection Pool"]
    PgBouncer --> Postgres["PostgreSQL 16 (pages, links, clicks, leads, payments)"]
    App --> Gemini["Gemini 2.5 Flash API (Circuit Breaker + Fallback)"]
    App --> Telegram["Telegram Bot API (Alerts + Voice/Text Webhook)"]
    App --> Payments["Kaspi/Card Checkout + HMAC Webhook"]
    App --> OTel["OTel Collector -> Prometheus + Tempo + Loki -> Grafana"]
    OTel --> Alerts["Alertmanager -> Phone Alert + AI On-Call Responder"]
```

## Key Architectural Decisions
- **Fastify + SSR HTML + Static Assets:** Eliminates separate frontend build drift and serves public creator pages in a single lightweight container (`node:22-alpine` hardened).
- **Resilience Layer (`src/integrations/resilience.ts`):** Every external API call uses `AbortController` timeouts, exponential backoff + jitter, and a 3-failure `CircuitBreaker` with graceful degradation.
- **Zero-Drift Contract:** `src/contract.test.ts` parses `openapi.yaml` and verifies live Fastify routes match the contract.
