# Anti-Wrapper ("Kill-the-Prompt") Proof

Why a user cannot replicate **QazLink** by pasting a prompt into ChatGPT/Claude in 30 seconds:
1. **Persistent Public Hosting & Routing:** Serves live internet-facing `https://qazlink.kz/@<slug>` pages and `302` tracked redirects (`/r/:id?utm_source=...`), which an LLM chat cannot host or route.
2. **Cryptographically Verified Payment & Idempotency State:** Verifies HMAC-SHA256 webhooks (`/webhooks/payments`), deduplicates `event_id` in PostgreSQL, and notifies creators via Telegram Bot API.
3. **Real-Time Attribution & Lead Storage:** Persists per-`utm_source` click counters, visitor contacts (`telegram`/`whatsapp`/`email`), and revenue analytics across sessions.
