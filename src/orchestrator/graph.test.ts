import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runOrchestratorGraph } from "./graph.js";

describe("managed orchestrator state graph", () => {
  it("rejects vague requests at Intake without spending dev tokens", async () => {
    const run = await runOrchestratorGraph({
      issueNumber: 6,
      source: "telegram-text",
      requester: "bek",
      requestText: "hi",
    });
    expect(run.finalState).toBe("rejected");
    expect(run.stages).toHaveLength(1);
    expect(run.stages[0].node).toBe("intake");
    expect(run.retriesUsed).toBe(0);
  });

  it("retries failed QA up to maxRetries and escalates when budget is exhausted", async () => {
    const run = await runOrchestratorGraph(
      {
        issueNumber: 7,
        source: "github-issue",
        requester: "qa",
        requestText: "Fix payment webhook idempotency check",
        maxRetries: 1,
      },
      {
        runQa: async () => ({ passed: false, failureReason: "Contract test failed", tokens: 500 }),
      },
    );
    expect(run.finalState).toBe("escalated");
    expect(run.retriesUsed).toBe(1);
    expect(run.stages.some((s) => s.node === "escalate")).toBe(true);
  });

  it("completes Intake -> PM -> EngReview -> Dev -> QA -> DeployDev and persists trace JSON", async () => {
    const dir = mkdtempSync(join(tmpdir(), "qazlink-orch-"));
    let qaCalls = 0;
    const run = await runOrchestratorGraph(
      {
        issueNumber: 6,
        source: "telegram-voice",
        requester: "bek",
        requestText: "Add Kaspi QR badge to creator digital product cards",
        maxRetries: 2,
      },
      {
        persistDir: dir,
        runQa: async () => {
          qaCalls += 1;
          return qaCalls === 1
            ? { passed: false, failureReason: "Missing unit test", tokens: 400 }
            : { passed: true, tokens: 600 };
        },
      },
    );

    expect(run.finalState).toBe("deployed_dev");
    expect(run.retriesUsed).toBe(1);
    expect(run.totalTokens).toBeGreaterThan(0);
    expect(existsSync(join(dir, `${run.runId}.json`))).toBe(true);
  });
});
