# QazLink — Product Requirements Document (PRD)

## 1. Problem & Target ICP
Kazakhstan creators, tutors, SMM specialists, and micro-merchants lose 20–40% of Instagram/TikTok/Telegram bio traffic because:
- Global link-in-bio tools (Linktree, Stan Store) lack KZT pricing, Kaspi Pay / local checkout hooks, and Kazakh/Russian UX.
- Creators paste raw WhatsApp/Telegram links with zero `utm_source` click attribution or lead capture.

## 2. Core Product Wedge
**QazLink** is a localized Creator Commerce Hub (`qazlink.kz/@<slug>`) combining:
1. **Cached Public Profile Pages (`/@:slug`, `/p/:slug`, `/api/p/:slug`):** Sub-50ms cached SSR + JSON pages with `Cache-Control: public, max-age=30`.
2. **Tracked Redirects & Attribution (`/r/:id?utm_source=...`):** Counts every click by `utm_source` without slowing redirects.
3. **KZT Digital Products & Kaspi/Card Checkout (`/api/checkout`, `/webhooks/payments`):** HMAC-SHA256 verified, idempotent payment confirmation with instant Telegram creator alerts.
4. **Lead Capture & AI Bio Studio (`/studio`, `/api/pages/:slug/leads`, `/api/ai/bio`):** Captures WhatsApp/Telegram/Email leads and generates localized KZ/RU/EN creator bios via Gemini API.
5. **Built-in Growth Loop:** Every public creator page includes a referral footer (`/?ref=<slug>`).

## 3. Non-Functional Requirements
- `openapi.yaml` is the strict single source of truth enforced by CI contract tests.
- TLS 1.2/1.3 everywhere, strict CSP headers, zero hardcoded secrets, HMAC-verified webhooks.
- Full 3-signal OpenTelemetry (Traces, Metrics, OTLP Logs) + Prometheus `/metrics`.
