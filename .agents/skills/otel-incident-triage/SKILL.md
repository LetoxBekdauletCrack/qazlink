---
name: otel-incident-triage
description: Strictly read-only SRE triage workflow inspecting OpenTelemetry traces, Prometheus metrics, OTLP logs, and recent Git commits.
---

# OTel Incident Triage (Read-Only)

## Rules
- Never mutate production state or auto-close incident issues without human verification.
- Always include `service`, `environment`, `deployed_version`, `owner`, and `dashboard_url`.

## Workflow
1. Inspect recent commits (`git log -n 10 --stat`) to correlate error spikes with deploys.
2. Query Prometheus RED metrics (`qazlink_http_requests_total`, `qazlink_http_request_duration_seconds`) filtered by `environment` and `version`.
3. Attach root-cause hypothesis and rollback command to the incident GitHub issue.
