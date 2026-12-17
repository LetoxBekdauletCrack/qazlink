# QazLink

Link-in-bio pages, KZT digital product checkout, lead capture, and UTM click attribution for Kazakhstan creators.

- **Production / Dev URLs:** `https://qazlink.kz` / `https://dev.qazlink.kz` *(configure DNS in `infra/terraform/main.tf` once domain is registered)*
- **API Contract:** [openapi.yaml](./openapi.yaml) (`3.1.0`, verified by `src/contract.test.ts`)

## Architecture

```mermaid
flowchart LR
    Web["Web Visitors & Creators (/, /studio, /@slug)"] --> Ingress["NGINX Ingress + TLS (cert-manager)"]
    Ingress --> App["Fastify SSR + API (src/server.ts)"]
    App --> Cache["Write-Invalidated Read Cache + PgBouncer + Postgres"]
    App --> Ext["Gemini AI / Telegram Bot / Kaspi Payments (Circuit Breakers)"]
    App --> OTel["OTel Collector -> Prometheus, Tempo, Loki, Grafana -> AI On-Call"]
```

## Quickstart

```bash
cp .env.example .env
npm ci
npm run lint && npm test && npm run build
npm start
```

Open `http://127.0.0.1:3000` for the Landing Page, `http://127.0.0.1:3000/studio` for the Creator Studio, and `http://127.0.0.1:3000/metrics` for Prometheus metrics. (Without `DATABASE_URL`, QazLink runs on an in-memory store; for PostgreSQL, apply `db/schema.sql` first.)

## Remaining Human-Only Actions Before Defense
- [ ] Configure GitHub **Settings -> Environments -> `production`** with **Required reviewers**, and add teammates under **Collaborators**.
- [ ] Register `.kz` domain, configure cloud credentials (`AWS_ROLE_ARN` for OIDC), run `terraform apply` + Helm deploy, and capture SSL Labs + Grafana screenshots.
- [ ] Complete **15 real Mom Test interviews** (`docs/product/cusdev-log.md`), onboard **20 external users**, and run the 1K–100K k6 cloud suite (`docs/load-testing/REPORT.md`) + live Chaos Game Day.
- [x] Export `presentation/final_presentation.pdf` (structured for Part A 7-minute defense).
- [ ] Upload a `.txt` file containing `https://github.com/LetoxBekdauletCrack/qazlink` to Moodle before **23:59**.
