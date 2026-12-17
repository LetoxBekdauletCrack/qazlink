import Fastify from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Store } from "./store.js";

const PageIn = z.object({ slug: z.string().regex(/^[a-z0-9-]{3,30}$/), title: z.string().min(1).max(80) });
const LinkIn = z.object({ label: z.string().min(1).max(80), url: z.string().url().startsWith("https://") });
const PayIn = z.object({ id: z.string().min(1), link_id: z.string().uuid(), amount: z.number().int().positive() });

export function build(store: Store, env = process.env) {
  const app = Fastify({ logger: true, bodyLimit: 10_000 });
  app.register(helmet);
  app.register(rateLimit, { max: 300, timeWindow: "1 minute" });
  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    (req as any).rawBody = body;
    try { done(null, JSON.parse(body as string)); } catch (e) { done(e as Error); }
  });

  const authed = (h: Record<string, unknown>) => h.authorization === `Bearer ${env.ADMIN_TOKEN}` && !!env.ADMIN_TOKEN;

  app.get("/health", async () => ({ ok: true })); // k8s probes only, never a load-test target

  app.get("/api/p/:slug", async (req, reply) => {
    const page = await store.getPage((req.params as any).slug);
    if (!page) return reply.code(404).send({ error: "not_found" });
    return reply.header("Cache-Control", "public, max-age=30").send(page);
  });

  app.post("/api/pages", async (req, reply) => {
    if (!authed(req.headers)) return reply.code(401).send({ error: "unauthorized" });
    const b = PageIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    return (await store.createPage(b.data.slug, b.data.title))
      ? reply.code(201).send(b.data)
      : reply.code(409).send({ error: "slug_taken" });
  });

  app.post("/api/pages/:slug/links", async (req, reply) => {
    if (!authed(req.headers)) return reply.code(401).send({ error: "unauthorized" });
    const b = LinkIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const l = await store.addLink((req.params as any).slug, b.data.label, b.data.url);
    return l ? reply.code(201).send(l) : reply.code(404).send({ error: "not_found" });
  });

  app.get("/r/:id", async (req, reply) => {
    const q = req.query as Record<string, string>;
    const url = await store.click((req.params as any).id, q.utm_source ?? "direct");
    return url ? reply.redirect(url, 302) : reply.code(404).send({ error: "not_found" });
  });

  app.post("/webhooks/payments", async (req, reply) => {
    const raw = (req as any).rawBody as string;
    const want = createHmac("sha256", env.WEBHOOK_SECRET ?? "").update(raw).digest("hex");
    const got = String(req.headers["x-signature"] ?? "");
    const ok = got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
    if (!env.WEBHOOK_SECRET || !ok) return reply.code(401).send({ error: "bad_signature" });
    const b = PayIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const fresh = await store.pay(b.data.id, b.data.link_id, b.data.amount);
    return reply.code(fresh ? 201 : 200).send({ duplicate: !fresh });
  });

  return app;
}
