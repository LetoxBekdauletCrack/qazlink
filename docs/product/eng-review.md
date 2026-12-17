# gstack `/plan-eng-review` — Architecture, Data Flow & Failure Modes

## Risks Identified & Mitigated
1. **Webhook Spoofing & Duplicate Billing:** Enforced raw-body HMAC-SHA256 `timingSafeEqual` check and `payments(event_id)` primary-key idempotency (`201` fresh vs `200 { duplicate: true }`).
2. **External API Hanging Request Threads:** Wrapped Gemini, Telegram, and Payment Gateway calls in `fetchWithResilience()` (`AbortController` timeouts, exponential backoff + jitter, 3-failure `CircuitBreaker`, deterministic fallbacks).
3. **High-Read DB Saturation (10K–100K Users):** Added write-invalidated `cachedStore()` (15s TTL), `Cache-Control: public, max-age=30`, and PgBouncer transaction pooling (`infra/helm/qazlink/templates/pgbouncer.yaml`).
4. **Spec Drift:** Added `src/contract.test.ts` validating `openapi.yaml` routes against Fastify in CI.
