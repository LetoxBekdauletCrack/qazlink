# Postmortem 01 — CI Container CVE Gate Failure & Unpinned Trivy Action

- **Date:** 2026-12-17
- **Severity:** High (Blocked `main` verification pipeline)
- **Status:** Resolved (PR #15, commit `4acce58`)

## Summary
The initial CI workflow referenced `aquasecurity/trivy-action@0.28.0`, which failed to resolve on GitHub Actions, and once pinned to `v0.36.0` (`a9c7b0f06e461e9d4b4d1711f154ee024b8d7ab8`), Trivy surfaced a CRITICAL vulnerability (`CVE-2026-137199` in `cross-spawn@7.0.6` bundled inside the base image's global `npm`/`yarn` directories) and Gitleaks flagged a static smoke header token.

## Root Cause
1. Unverified mutable action tag (`0.28.0`) instead of an immutable commit SHA.
2. Runtime `node:22-alpine` image retained unused `npm`, `corepack`, and `yarn` toolchains containing vulnerable `cross-spawn`.
3. Hardcoded `Authorization: Bearer ci-token` literal in `.github/workflows/ci.yml` triggered `curl-auth-header`.

## Resolution
1. Pinned `aquasecurity/trivy-action` to `v0.36.0` commit SHA and upgraded `gitleaks/gitleaks-action@v3`.
2. Hardened `Dockerfile` runtime stage with `apk upgrade --no-cache` and stripped `/usr/local/lib/node_modules/npm`, `corepack`, and `/opt/yarn*`.
3. Generated ephemeral smoke tokens via `openssl rand -hex 16`.

## Action Items
- [x] Enforce Trivy `CRITICAL` exit-code `1` and Gitleaks on every PR (PR #15).
- [ ] Execute live Kubernetes pod-kill & DB-saturation Chaos Game Day once EKS cluster & `.kz` domain are live (`#13`).
