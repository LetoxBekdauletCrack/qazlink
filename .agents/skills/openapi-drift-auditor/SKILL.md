---
name: openapi-drift-auditor
description: Audits QazLink Fastify routes and Zod schemas against openapi.yaml to prevent spec/code drift before PR merge.
---

# OpenAPI Drift Auditor

## When to Trigger
- Before any PR touching `src/server.ts`, `src/store.ts`, or `openapi.yaml`.

## Checklist
1. Parse `openapi.yaml` (3.1.0) and verify every `paths.<path>.<method>` exists in `build()` inside `src/server.ts`.
2. Verify request body `required` fields and Zod schemas (`PageIn`, `LinkIn`, `LeadIn`, `PayIn`, `CheckoutIn`, `BioIn`) match component schemas.
3. Run `npx vitest run src/contract.test.ts` and block merge if any route or status code diverges.
