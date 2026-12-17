---
name: domain-invariants-reviewer
description: Reviews QazLink payment idempotency, HMAC signature checks, HTTPS link validation, and UTM attribution parity across memoryStore and pgStore.
---

# Domain Invariants Reviewer

## Invariants
1. **Webhook Security:** `/webhooks/payments` must verify `x-signature` via `timingSafeEqual` over raw request body bytes before parsing JSON.
2. **Idempotency:** Duplicate `event_id` returns HTTP `200 { duplicate: true }` without double-counting revenue.
3. **Link Safety:** Outbound links must start with `https://`; HTML views must escape all user-controlled text.
4. **Store Parity:** `memoryStore` and `pgStore` must record identical click `utm`, lead counts, and KZT payment totals.
5. **Load Safety:** Never target `/health` in any load-test script.
