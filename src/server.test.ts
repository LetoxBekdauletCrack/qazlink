import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { build } from "./server.js";
import { memoryStore } from "./store.js";

const env = { ADMIN_TOKEN: "t", WEBHOOK_SECRET: "s" } as NodeJS.ProcessEnv;
const auth = { authorization: "Bearer t" };

describe("qazlink", () => {
  it("creates a page, adds a link, redirects and counts the click", async () => {
    const app = build(memoryStore(), env);
    expect((await app.inject({ method: "POST", url: "/api/pages", headers: auth, payload: { slug: "aiya", title: "Aiya" } })).statusCode).toBe(201);
    const link = (await app.inject({ method: "POST", url: "/api/pages/aiya/links", headers: auth, payload: { label: "Shop", url: "https://example.kz" } })).json();
    expect((await app.inject({ url: `/r/${link.id}?utm_source=ig` })).statusCode).toBe(302);
    expect((await app.inject({ url: "/api/p/aiya" })).json().links[0].clicks).toBe(1);
  });

  it("rejects writes without token and non-https links", async () => {
    const app = build(memoryStore(), env);
    expect((await app.inject({ method: "POST", url: "/api/pages", payload: { slug: "abc", title: "x" } })).statusCode).toBe(401);
    await app.inject({ method: "POST", url: "/api/pages", headers: auth, payload: { slug: "abc", title: "x" } });
    expect((await app.inject({ method: "POST", url: "/api/pages/abc/links", headers: auth, payload: { label: "x", url: "http://bad.kz" } })).statusCode).toBe(400);
  });

  it("verifies webhook signature and is idempotent", async () => {
    const app = build(memoryStore(), env);
    const body = JSON.stringify({ id: "evt1", link_id: "3f2b1c0e-8a4d-4c1e-9d55-0a1b2c3d4e5f", amount: 5000 });
    const sig = createHmac("sha256", "s").update(body).digest("hex");
    const send = (x: string) => app.inject({ method: "POST", url: "/webhooks/payments", headers: { "content-type": "application/json", "x-signature": x }, payload: body });
    expect((await send("bad")).statusCode).toBe(401);
    expect((await send(sig)).statusCode).toBe(201);
    expect((await send(sig)).json().duplicate).toBe(true);
  });
});
