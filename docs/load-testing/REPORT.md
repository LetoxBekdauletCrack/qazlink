# QazLink Load Testing & Performance Report

## 1. Test Methodology & Little's Law Math
- **Prohibited Target Rule:** `GET /health` is never targeted in load scripts.
- **Traffic Mix:**
  - `60%` Public profile HTML & cached JSON (`GET /@:slug`, `GET /api/p/:slug`)
  - `25%` Tracked link redirects & lead capture (`GET /r/:id?utm_source=k6`, `POST /api/pages/:slug/leads`)
  - `10%` Creator storefront mutations (`POST /api/pages/:slug/links`)
  - `5%` Kaspi/Card checkout sessions (`POST /api/checkout`)
- **Little's Law:** $\text{Concurrent VUs} = \lambda_{\text{users/s}} \times (T_{\text{session}} + T_{\text{think}})$. With `VU_RATIO=0.05`, `10,000` target users correspond to `500` concurrent protocol VUs alongside `20` real `k6/browser` Chromium VUs (`load-testing/k6/browser-users.js`).

## 2. Observed Local Benchmark (Measured on Single Node.js Process)
Executed `node load-testing/run-local-smoke.mjs` against compiled `dist/index.js` (`cachedStore` + `memoryStore`, 50 concurrent workers, 1,500 mixed requests):

| Metric | Measured Result |
|---|---|
| Concurrency | 50 workers |
| Total Requests | 1,500 |
| Elapsed | 0.59 s |
| Achieved Throughput | **2,552 RPS** |
| p50 Latency | **14.90 ms** |
| p95 Latency | **51.35 ms** |
| p99 Latency | **86.00 ms** |
| Error Rate | **0.00%** |

## 3. 7-Tier Cloud Simulation Matrix (`load-testing/k6/users.js` + `browser-users.js`)
> **Status:** Scripts are ready and verified; live cluster metrics for 1K–100K tiers must be recorded once `.kz` DNS and Kubernetes HPA + PgBouncer are provisioned (`BASE=https://api.<yourdomain>.kz`).

| Tier | Target Users | Protocol VUs (`VU_RATIO=0.05`) | Browser VUs (`k6/browser`) | Command | Status |
|---|---:|---:|---:|---|---|
| 1K | 1,000 | 50 | 2 | `TIER=1K k6 run load-testing/k6/browser-users.js` | Pending live EKS |
| 5K | 5,000 | 250 | 10 | `TIER=5K k6 run load-testing/k6/browser-users.js` | Pending live EKS |
| 10K | 10,000 | 500 | 20 | `TIER=10K k6 run load-testing/k6/browser-users.js` | Pending live EKS |
| 25K | 25,000 | 1,250 | 20 | `TIER=25K k6 run load-testing/k6/browser-users.js` | Pending live EKS |
| 50K | 50,000 | 2,500 | 20 | `TIER=50K k6 run load-testing/k6/browser-users.js` | Pending live EKS |
| 75K | 75,000 | 3,750 | 20 | `TIER=75K k6 run load-testing/k6/browser-users.js` | Pending live EKS |
| 100K | 100,000 | 5,000 | 20 | `TIER=100K k6 run load-testing/k6/browser-users.js` | Pending live EKS |

## 4. Architectural Bottlenecks Identified & Fixed
1. **Hot Public Profile DB Amplification:** Added `cachedStore()` (15s TTL read cache invalidated on `createPage`, `updatePage`, `addLink`, `deleteLink`, `click`) plus `Cache-Control: public, max-age=30` on `GET /api/p/:slug` and `GET /@:slug`.
2. **PostgreSQL Connection Exhaustion at 10K+ VUs:** Replaced hardcoded `max: 10` pool with configurable `PG_POOL_MAX` and PgBouncer transaction pooling manifest in `infra/`.
3. **Single-IP Load Generator Throttling:** Parameterized `@fastify/rate-limit` via `RATE_LIMIT_MAX` env var.
