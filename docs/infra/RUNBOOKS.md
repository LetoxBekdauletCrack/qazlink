# QazLink Production Runbooks (Top 5 Failure Modes)

## 1. Elevated 5xx Error Rate (`QazLinkHighErrorRate`)
- **Symptoms:** 5xx ratio > 5% for 1m on `prod`.
- **Triage:** Check `.github/workflows/ai-oncall.yml` diagnostic issue, inspect Grafana RED dashboard filtered by `environment=production` and `version`, and inspect Loki logs by `trace_id`.
- **Mitigation:** Roll back via `helm rollback qazlink-prod 0 -n prod` or re-run `.github/workflows/promote.yml` with the last known good `dev-<sha>` tag.

## 2. High p95 Latency / DB Pool Saturation (`QazLinkHighLatencyP95`)
- **Symptoms:** `p95 > 500ms` for 2m.
- **Triage:** Verify PgBouncer active client connections (`SHOW POOLS;`) and HPA replica count (`kubectl get hpa -n prod`).
- **Mitigation:** Confirm `PG_POOL_MAX` matches PgBouncer `DEFAULT_POOL_SIZE` and scale HPA min replicas if CPU > 70%.

## 3. External API Outage (Gemini / Telegram / Payment Gateway)
- **Symptoms:** `qazlink_external_api_errors_total` increasing; `CircuitBreaker` open.
- **Mitigation:** Application degrades automatically (`generateCreatorBio` returns localized deterministic copy; `/api/checkout` falls back to sandbox checkout). Verify upstream status before resetting.

## 4. Pod CrashLoopBackOff or Failed Readiness Probe
- **Triage:** `kubectl describe pod -l app=qazlink -n prod` and `kubectl logs -l app=qazlink -n prod --previous`.
- **Mitigation:** Verify `qazlink-secrets` keys (`ADMIN_TOKEN`, `SESSION_SECRET`, `WEBHOOK_SECRET`, `DATABASE_URL`) and `db/schema.sql` migration state.

## 5. TLS Certificate Expiry / Ingress Failure
- **Triage:** `kubectl get certificate -A` and `kubectl describe clusterissuer letsencrypt-prod`.
- **Mitigation:** Verify `.kz` DNS A/CNAME records resolve to the NGINX Ingress LoadBalancer IP and port 80 HTTP-01 challenge is reachable.
