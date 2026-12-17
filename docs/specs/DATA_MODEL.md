# QazLink — Data Model

Defined in [db/schema.sql](../../db/schema.sql) and mirrored in [src/store.ts](../../src/store.ts):

| Table | Purpose | Key Indexes / Constraints |
|---|---|---|
| `users` | Registered creator accounts | `email` unique |
| `pages` | Creator storefronts (`slug`, `title`, `bio`, `locale`, `theme`) | `slug` PK (`^[a-z0-9-]{3,30}$`), FK `owner_id` |
| `links` | Outbound tracked links & KZT digital products (`kind`, `price_kzt`) | `links_page_idx(page_slug, created_at)` |
| `clicks` | Click attribution events (`link_id`, `utm`, `at`) | `clicks_link_idx(link_id, utm)` |
| `leads` | Captured visitor contacts (`page_slug`, `contact`, `channel`) | `leads_page_idx(page_slug, at)` |
| `payments` | Idempotent payment records (`event_id` PK, `link_id`, `amount`, `provider`) | `payments_link_idx(link_id)` |
| `intents` | High-intent pricing CTA captures (`plan`, `contact`, `source`) | `id` PK |
