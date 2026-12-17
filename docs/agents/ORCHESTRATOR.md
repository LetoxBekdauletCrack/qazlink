# Managed Agent Orchestrator & Graph Loop

Implemented in [src/orchestrator/graph.ts](../../src/orchestrator/graph.ts) and verified by [src/orchestrator/graph.test.ts](../../src/orchestrator/graph.test.ts).

```mermaid
flowchart LR
    Intake["1. Intake & Necessity Validator"] -->|Rejected| Reject["Ask / Push Back"]
    Intake -->|Approved| PM["2. PM Spec Agent"]
    PM --> Eng["3. Architect / Eng Review"]
    Eng --> Dev["4. Dev Agent (Isolated Branch)"]
    Dev --> QA["5. QA & Security Gates"]
    QA -->|Fail & Budget Left| Dev
    QA -->|Budget Exhausted| Escalate["Escalate to Human"]
    QA -->|All Checks Pass| DeployDev["6. Deploy DEV + Evidence"]
```

## Safeguards
- **Necessity Gate:** Rejects vague prompts (`< 10` chars or non-actionable strings) before spending Dev/QA tokens.
- **Bounded Loops:** Hard `maxRetries` (default `2`) and `tokenBudget` (`40,000` tokens) prevent runaway loops.
- **Phone Trigger:** Telegram webhook (`POST /api/integrations/telegram/webhook`) invokes `runOrchestratorGraph` for text and voice commands.
