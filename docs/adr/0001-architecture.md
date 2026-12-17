# ADR-0001: Single-Container Fastify + SSR Storefront & Contract-First OpenAPI

- **Status:** Accepted
- **Date:** 2026-12-17

## Context
We need sub-50ms public creator pages under high read concurrency (1K–100K simulated users), strict OpenAPI 3.1 contract parity, minimal container attack surface, and rapid iteration before launch.

## Decision
1. Serve SSR HTML (`src/views.ts`) and strict-CSP static assets (`public/styles.css`, `public/app.js`) directly from Fastify alongside the JSON API.
2. Wrap `pgStore` with a write-invalidated TTL read cache (`cachedStore`) and configurable `PG_POOL_MAX` behind PgBouncer.
3. Enforce `openapi.yaml` parity via automated Vitest contract tests (`src/contract.test.ts`).

## Consequences
- Single hardened container image (`qazlink`) with zero Trivy critical CVEs and sub-second cold start.
- Zero CORS/BFF mismatch between frontend and backend.
