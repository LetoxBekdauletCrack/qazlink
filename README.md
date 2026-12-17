# QazLink
Link-in-bio pages with tracked links and payments for Kazakhstan creators.
Live URLs: TODO (prod and dev `.kz`). Architecture diagram: TODO.

## Quickstart
cp .env.example .env && npm ci && npm test && npm run dev
(Without DATABASE_URL the API uses an in-memory store. For Postgres run `db/schema.sql` first.)

## Owner checklist (humans must do these)
- [ ] Create repo, push, run `bash scripts/create-issues.sh`
- [ ] Buy `.kz` domain, cloud account, Terraform in `infra/`
- [ ] 15 real Mom Test interviews, 20 real users, 3 validation proofs
- [ ] Run real load tests, chaos drill, phone screenshots; fill REPORT.md and postmortem with REAL data
