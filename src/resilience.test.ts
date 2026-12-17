import { describe, expect, it } from "vitest";
import { CircuitBreaker, fetchWithResilience } from "./integrations/resilience.js";
import { generateCreatorBio } from "./integrations/gemini.js";
import { sendTelegramMessage } from "./integrations/telegram.js";
import { createCheckoutSession } from "./integrations/payments.js";

describe("external API resilience", () => {
  it("retries transient 503s and opens circuit breaker after threshold failures", async () => {
    const breaker = new CircuitBreaker("test-api", 2, 10_000);
    let calls = 0;
    const flaky = async () => {
      calls += 1;
      return new Response("down", { status: 503 });
    };

    await expect(
      fetchWithResilience("https://mock.local/1", { method: "GET" }, breaker, { maxRetries: 1, baseDelayMs: 1, fetchImpl: flaky }),
    ).rejects.toThrow();
    expect(calls).toBe(2);
    expect(breaker.state()).toBe("closed");

    await expect(
      fetchWithResilience("https://mock.local/1", { method: "GET" }, breaker, { maxRetries: 0, baseDelayMs: 1, fetchImpl: flaky }),
    ).rejects.toThrow();
    expect(breaker.state()).toBe("open");

    await expect(
      fetchWithResilience("https://mock.local/1", { method: "GET" }, breaker, { fetchImpl: flaky }),
    ).rejects.toThrow("Circuit breaker open");
  });

  it("calls Gemini, Telegram, and Payment Gateway cleanly with mocked responses", async () => {
    const geminiMock = async () =>
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"bio":"Almaty UX mentor","offerHeadline":"Book 1:1"}' }] } }],
        }),
        { status: 200 },
      );
    const bio = await generateCreatorBio({ name: "Aruzhan", niche: "UX", locale: "en" }, { GEMINI_API_KEY: "k" } as NodeJS.ProcessEnv, geminiMock);
    expect(bio).toEqual({ bio: "Almaty UX mentor", offerHeadline: "Book 1:1", source: "gemini" });

    const tgMock = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
    const tg = await sendTelegramMessage("Hello", { TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "42" } as NodeJS.ProcessEnv, tgMock);
    expect(tg).toEqual({ sent: true, mode: "live" });

    const payMock = async () => new Response(JSON.stringify({ checkoutUrl: "https://kaspi.kz/pay/123" }), { status: 200 });
    const pay = await createCheckoutSession(
      { slug: "aiya", linkId: "3f2b1c0e-8a4d-4c1e-9d55-0a1b2c3d4e5f", amount: 5000, provider: "kaspi" },
      { PAYMENT_GATEWAY_URL: "https://gw.local/checkout", PAYMENT_GATEWAY_KEY: "k" } as NodeJS.ProcessEnv,
      payMock,
    );
    expect(pay.mode).toBe("gateway");
    expect(pay.checkoutUrl).toBe("https://kaspi.kz/pay/123");
  });
});
