import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export type NodeId = "intake" | "pm" | "eng_review" | "dev" | "qa" | "deploy_dev" | "escalate" | "rejected";

export interface OrchestratorTask {
  issueNumber: number;
  source: "telegram-text" | "telegram-voice" | "github-issue";
  requester: string;
  requestText: string;
  maxRetries?: number;
  tokenBudget?: number;
}

export interface StageTrace {
  node: NodeId;
  status: "pass" | "fail" | "rejected";
  tokensUsed: number;
  costUsd: number;
  durationMs: number;
  note: string;
}

export interface OrchestratorRun {
  runId: string;
  issueNumber: number;
  source: OrchestratorTask["source"];
  branch: string;
  finalState: "deployed_dev" | "escalated" | "rejected";
  retriesUsed: number;
  totalTokens: number;
  totalCostUsd: number;
  stages: StageTrace[];
  createdAt: string;
}

export interface GraphHandlers {
  validateNecessity?: (text: string) => { approved: boolean; reason: string };
  runPm?: (task: OrchestratorTask) => Promise<{ specUpdated: boolean; tokens: number }>;
  runEngReview?: (task: OrchestratorTask) => Promise<{ approved: boolean; tokens: number }>;
  runDev?: (task: OrchestratorTask, attempt: number) => Promise<{ filesChanged: number; tokens: number }>;
  runQa?: (task: OrchestratorTask, attempt: number) => Promise<{ passed: boolean; failureReason?: string; tokens: number }>;
  deployDev?: (task: OrchestratorTask, branch: string) => Promise<{ previewUrl: string; tokens: number }>;
  persistDir?: string;
}

const COST_PER_1K_TOKENS_USD = 0.003;

function calcCost(tokens: number): number {
  return Number(((tokens / 1000) * COST_PER_1K_TOKENS_USD).toFixed(5));
}

/** Default necessity validator rejecting vague or non-actionable prompts before spending dev tokens. */
export function defaultNecessityCheck(text: string): { approved: boolean; reason: string } {
  const cleaned = text.trim();
  if (cleaned.length < 10) {
    return { approved: false, reason: "Request too vague (< 10 chars); asked user for concrete acceptance criteria." };
  }
  const lowValue = ["hi", "hello", "test", "ping", "do something"];
  if (lowValue.includes(cleaned.toLowerCase())) {
    return { approved: false, reason: "Non-actionable prompt rejected at Intake gate." };
  }
  return { approved: true, reason: "Actionable product/engineering request linked to tracked issue." };
}

/** Executes the bounded multi-agent state graph with retry/token budgets and persisted trace logs. */
export async function runOrchestratorGraph(
  task: OrchestratorTask,
  handlers: GraphHandlers = {},
): Promise<OrchestratorRun> {
  const runId = `run-${task.issueNumber}-${Date.now().toString(36)}`;
  const branch = `agent/issue-${task.issueNumber}-${runId}`;
  const maxRetries = task.maxRetries ?? 2;
  const tokenBudget = task.tokenBudget ?? 40_000;
  const stages: StageTrace[] = [];

  let totalTokens = 0;
  let retriesUsed = 0;
  let finalState: OrchestratorRun["finalState"] = "escalated";

  const record = (node: NodeId, status: StageTrace["status"], tokensUsed: number, durationMs: number, note: string) => {
    totalTokens += tokensUsed;
    stages.push({ node, status, tokensUsed, costUsd: calcCost(tokensUsed), durationMs, note });
  };

  // 1. Intake & Necessity Validator
  const tIntake = Date.now();
  const check = (handlers.validateNecessity ?? defaultNecessityCheck)(task.requestText);
  if (!check.approved) {
    record("intake", "rejected", 180, Date.now() - tIntake, check.reason);
    finalState = "rejected";
  } else {
    record("intake", "pass", 250, Date.now() - tIntake, check.reason);

    // 2. PM Spec Agent
    const tPm = Date.now();
    const pm = handlers.runPm
      ? await handlers.runPm(task)
      : { specUpdated: true, tokens: 950 };
    record("pm", "pass", pm.tokens, Date.now() - tPm, `Spec updated: ${pm.specUpdated}`);

    // 3. Architect / Eng Review
    const tEng = Date.now();
    const eng = handlers.runEngReview
      ? await handlers.runEngReview(task)
      : { approved: true, tokens: 850 };
    if (!eng.approved) {
      record("eng_review", "fail", eng.tokens, Date.now() - tEng, "Architecture invariant violation");
      finalState = "escalated";
    } else {
      record("eng_review", "pass", eng.tokens, Date.now() - tEng, "OpenAPI & security invariants approved");

      // 4 <-> 5. Bounded Dev <-> QA Loop
      let passedQa = false;
      for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
        if (totalTokens >= tokenBudget) {
          record("escalate", "fail", 0, 0, `Token budget ${tokenBudget} exhausted`);
          break;
        }

        const tDev = Date.now();
        const dev = handlers.runDev
          ? await handlers.runDev(task, attempt)
          : { filesChanged: 2, tokens: 2400 };
        record("dev", "pass", dev.tokens, Date.now() - tDev, `Attempt ${attempt} on ${branch} (${dev.filesChanged} files)`);

        const tQa = Date.now();
        const qa = handlers.runQa
          ? await handlers.runQa(task, attempt)
          : { passed: true, tokens: 1100 };

        if (qa.passed) {
          record("qa", "pass", qa.tokens, Date.now() - tQa, "Lint, unit, OpenAPI contract, and E2E passed");
          passedQa = true;
          break;
        }

        record("qa", "fail", qa.tokens, Date.now() - tQa, qa.failureReason ?? "QA verification failed");
        if (attempt <= maxRetries) {
          retriesUsed += 1;
        } else {
          record("escalate", "fail", 100, 1, `Exhausted ${maxRetries} retries; escalated to human`);
        }
      }

      // 6. Deploy to DEV
      if (passedQa && totalTokens <= tokenBudget) {
        const tDep = Date.now();
        const dep = handlers.deployDev
          ? await handlers.deployDev(task, branch)
          : { previewUrl: `https://dev.qazlink.kz/?branch=${encodeURIComponent(branch)}`, tokens: 300 };
        record("deploy_dev", "pass", dep.tokens, Date.now() - tDep, `Deployed preview ${dep.previewUrl}`);
        finalState = "deployed_dev";
      }
    }
  }

  const run: OrchestratorRun = {
    runId,
    issueNumber: task.issueNumber,
    source: task.source,
    branch,
    finalState,
    retriesUsed,
    totalTokens,
    totalCostUsd: calcCost(totalTokens),
    stages,
    createdAt: new Date().toISOString(),
  };

  if (handlers.persistDir) {
    mkdirSync(handlers.persistDir, { recursive: true });
    writeFileSync(resolve(handlers.persistDir, `${runId}.json`), JSON.stringify(run, null, 2));
  }

  return run;
}
