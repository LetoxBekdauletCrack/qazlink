import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { build } from "./server.js";
import { cachedStore, memoryStore } from "./store.js";

const env = {
  ADMIN_TOKEN: "t",
  SESSION_SECRET: "sec",
  WEBHOOK_SECRET: "s",
  APP_ENV: "test",
  APP_VERSION: "0.2.0-test",
  TELEGRAM_WEBHOOK_SECRET: "tg-sec",
} as NodeJS.ProcessEnv;
const auth = { authorization: "Bearer t" };

describe("qazlink website & API", () => {
  it("serves landing, studio, assets, and public creator webpage", async () => {
    const app = build(memoryStore(), env);
    expect((await app.inject({ url: "/" })).statusCode).toBe(200);
    expect((await app.inject({ url: "/studio" })).statusCode).toBe(200);
    expect((await app.inject({ url: "/assets/styles.css" })).headers["content-type"]).toContain("text/css");
    expect((await app.inject({ url: "/assets/app.js" })).headers["content-type"]).toContain("javascript");

    await app.inject({
      method: "POST",
      url: "/api/pages",
      headers: auth,
      payload: { slug: "aiya", title: "Aiya Store", bio: "Almaty style" },
    });
    const pub = await app.inject({ url: "/@aiya" });
    expect(pub.statusCode).toBe(200);
    expect(pub.body).toContain("Aiya Store");
    expect(pub.body).toContain("Almaty style");
  });

  it("registers a creator, creates page, adds product link, tracks utm clicks, leads, and revenue", async () => {
    const app = build(cachedStore(memoryStore(), 5000), env);
    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email: "creator@qazlink.kz", password: "password123" },
    });
    expect(reg.statusCode).toBe(201);
    const userAuth = { authorization: `Bearer ${reg.json().token}` };

    expect(
      (await app.inject({ method: "POST", url: "/api/pages", headers: userAuth, payload: { slug: "dana", title: "Dana" } }))
        .statusCode,
    ).toBe(201);

    const link = (
      await app.inject({
        method: "POST",
        url: "/api/pages/dana/links",
        headers: userAuth,
        payload: { label: "Guide", url: "https://example.kz/guide", kind: "product", price_kzt: 4900 },
      })
    ).json();

    expect((await app.inject({ url: `/r/${link.id}?utm_source=ig` })).statusCode).toBe(302);
    expect((await app.inject({ url: `/r/${link.id}?utm_source=tiktok` })).statusCode).toBe(302);
    expect((await app.inject({ method: "POST", url: "/api/pages/dana/leads", payload: { contact: "@buyer", channel: "telegram" } })).statusCode).toBe(201);

    const payBody = JSON.stringify({ id: "evt-rev-1", link_id: link.id, amount: 4900, provider: "kaspi" });
    const sig = createHmac("sha256", "s").update(payBody).digest("hex");
    expect(
      (await app.inject({ method: "POST", url: "/webhooks/payments", headers: { "content-type": "application/json", "x-signature": sig }, payload: payBody })).statusCode,
    ).toBe(201);

    const stats = (await app.inject({ url: "/api/pages/dana/analytics", headers: userAuth })).json();
    expect(stats.totalClicks).toBe(2);
    expect(stats.byUtm).toEqual({ ig: 1, tiktok: 1 });
    expect(stats.totalLeads).toBe(1);
    expect(stats.totalRevenueKzt).toBe(4900);
    expect(stats.paymentCount).toBe(1);
  });

  it("rejects writes without token and non-https links", async () => {
    const app = build(memoryStore(), env);
    expect((await app.inject({ method: "POST", url: "/api/pages", payload: { slug: "abc", title: "x" } })).statusCode).toBe(401);
    await app.inject({ method: "POST", url: "/api/pages", headers: auth, payload: { slug: "abc", title: "x" } });
    expect(
      (await app.inject({ method: "POST", url: "/api/pages/abc/links", headers: auth, payload: { label: "x", url: "http://bad.kz" } }))
        .statusCode,
    ).toBe(400);
  });

  it("verifies webhook signature and is idempotent", async () => {
    const app = build(memoryStore(), env);
    const body = JSON.stringify({ id: "evt1", link_id: "3f2b1c0e-8a4d-4c1e-9d55-0a1b2c3d4e5f", amount: 5000 });
    const sig = createHmac("sha256", "s").update(body).digest("hex");
    const send = (x: string) =>
      app.inject({
        method: "POST",
        url: "/webhooks/payments",
        headers: { "content-type": "application/json", "x-signature": x },
        payload: body,
      });
    expect((await send("bad")).statusCode).toBe(401);
    expect((await send(sig)).statusCode).toBe(201);
    expect((await send(sig)).json().duplicate).toBe(true);
  });

  it("handles AI bio, checkout, intent, telegram webhook, and prometheus metrics with env/version labels", async () => {
    const app = build(memoryStore(), env);
    await app.inject({ method: "POST", url: "/api/pages", headers: auth, payload: { slug: "shop", title: "Shop" } });
    const link = (
      await app.inject({
        method: "POST",
        url: "/api/pages/shop/links",
        headers: auth,
        payload: { label: "Course", url: "https://example.kz/course", kind: "product", price_kzt: 9900 },
      })
    ).json();

    const bioRes = await app.inject({
      method: "POST",
      url: "/api/ai/bio",
      headers: auth,
      payload: { name: "Arman", niche: "SMM", locale: "kz" },
    });
    expect(bioRes.statusCode).toBe(200);
    expect(bioRes.json().bio).toContain("Arman");

    const checkout = await app.inject({
      method: "POST",
      url: "/api/checkout",
      payload: { slug: "shop", linkId: link.id, amount: 9900, provider: "kaspi" },
    });
    expect(checkout.statusCode).toBe(201);
    expect(checkout.json().mode).toBe("sandbox");

    const intent = await app.inject({
      method: "POST",
      url: "/api/intent",
      payload: { plan: "Pro-4900KZT", contact: "@arman", source: "pricing" },
    });
    expect(intent.statusCode).toBe(201);

    const tg = await app.inject({
      method: "POST",
      url: "/api/integrations/telegram/webhook",
      headers: { "x-telegram-bot-api-secret-token": "tg-sec" },
      payload: { message: { chat: { id: 123 }, from: { username: "bek" }, text: "/build add QR button" } },
    });
    expect(tg.statusCode).toBe(202);
    expect(tg.json().command.kind).toBe("text");

    const metrics = await app.inject({ url: "/metrics" });
    expect(metrics.statusCode).toBe(200);
    expect(metrics.body).toContain('environment="test"');
    expect(metrics.body).toContain('version="0.2.0-test"');
  });
});
