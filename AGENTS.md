# AGENTS.md
Product: QazLink, a Linktree / Stan Store edition for Kazakhstan creators.
Stack: TypeScript, Fastify, PostgreSQL, zod. Contract: `openapi.yaml` is the source of truth.
Commands: `npm ci`, `npm run lint`, `npm test`, `npm run build`.
Rules: every change needs a labeled GitHub Issue and a PR with `Closes #<id>`. No direct pushes to main. Never commit `.env` or secrets. Never use `/health` as a load-test target. Write a failing test first for every bug. Stay inside the token and retry budget of the run.
