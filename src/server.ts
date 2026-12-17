import Fastify from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import type { Store } from "./store.js";
import { createTelemetry, withSpan, type TelemetryHandle } from "./telemetry.js";
import { generateCreatorBio } from "./integrations/gemini.js";
import { parseTelegramUpdate, sendTelegramMessage } from "./integrations/telegram.js";
import { createCheckoutSession, verifyWebhookSignature } from "./integrations/payments.js";
import { runOrchestratorGraph } from "./orchestrator/graph.js";
import { renderLanding, renderPublicPage, renderStudio } from "./views.js";

const SlugParam = z.string().regex(/^[a-z0-9-]{3,30}$/);
const AuthIn = z.object({ email: z.string().email(), password: z.string().min(6).max(128) });
const PageIn = z.object({
  slug: SlugParam,
  title: z.string().min(1).max(80),
  bio: z.string().max(240).optional(),
  locale: z.enum(["kz", "ru", "en"]).optional(),
  theme: z.enum(["steppe", "almaty", "astana"]).optional(),
});
const PagePatch = z.object({
  title: z.string().min(1).max(80).optional(),
  bio: z.string().max(240).optional(),
  locale: z.enum(["kz", "ru", "en"]).optional(),
  theme: z.enum(["steppe", "almaty", "astana"]).optional(),
});
const LinkIn = z.object({
  label: z.string().min(1).max(80),
  url: z.string().url().startsWith("https://"),
  kind: z.enum(["link", "product"]).optional(),
  price_kzt: z.number().int().min(0).max(50_000_000).optional(),
});
const LeadIn = z.object({
  contact: z.string().min(2).max(120),
  channel: z.enum(["email", "telegram", "whatsapp"]).optional(),
});
const IntentIn = z.object({
  plan: z.string().min(1).max(60),
  contact: z.string().min(2).max(120),
  source: z.string().max(60).optional(),
});
const BioIn = z.object({
  name: z.string().min(1).max(80),
  niche: z.string().min(1).max(80),
  locale: z.enum(["kz", "ru", "en"]).default("ru"),
});
const CheckoutIn = z.object({
  slug: SlugParam,
  linkId: z.string().uuid(),
  amount: z.number().int().positive(),
  provider: z.enum(["kaspi", "card"]).default("kaspi"),
  buyerContact: z.string().max(120).optional(),
});
const PayIn = z.object({
  id: z.string().min(1),
  link_id: z.string().uuid(),
  amount: z.number().int().positive(),
  provider: z.enum(["kaspi", "card"]).optional(),
});

function loadAsset(name: string): string {
  return readFileSync(resolve(process.cwd(), "public", name), "utf8");
}

function hashPassword(password: string, salt: string): string {
  return createHmac("sha256", salt).update(password).digest("hex");
}

function issueUserToken(userId: string, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ sub: userId, iat: Date.now() })).toString("base64url");
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifyUserToken(token: string, secret: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const want = createHmac("sha256", secret).update(payload).digest("hex");
  if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub?: string };
    return parsed.sub ?? null;
  } catch {
    return null;
  }
}

export function build(store: Store, env = process.env, telemetry?: TelemetryHandle) {
  const metrics = telemetry ?? createTelemetry(env);
  const sessionSecret = env.SESSION_SECRET || env.ADMIN_TOKEN || "qazlink-local-session-secret";
  const stylesCss = loadAsset("styles.css");
  const appJs = loadAsset("app.js");

  const app = Fastify({
    logger: {
      redact: ["req.headers.authorization", "req.headers['x-signature']", "req.body.password"],
    },
    bodyLimit: 25_000,
  });

  app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
      },
    },
  });

  app.register(rateLimit, {
    max: Number(env.RATE_LIMIT_MAX ?? 1000),
    timeWindow: "1 minute",
  });

  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    (req as unknown as { rawBody: string }).rawBody = body as string;
    try {
      done(null, JSON.parse(body as string));
    } catch (e) {
      done(e as Error);
    }
  });

  app.addHook("onRequest", async (req) => {
    (req as unknown as { _startHr?: bigint })._startHr = process.hrtime.bigint();
  });

  app.addHook("onResponse", async (req, reply) => {
    const route = req.routeOptions?.url || req.url.split("?")[0];
    const status = String(reply.statusCode);
    metrics.httpRequests.inc({ method: req.method, route, status });
    const start = (req as unknown as { _startHr?: bigint })._startHr;
    if (start) {
      const sec = Number(process.hrtime.bigint() - start) / 1e9;
      metrics.httpDuration.observe({ method: req.method, route, status }, sec);
    }
  });

  const getBearerUser = (headers: Record<string, unknown>): string | null => {
    const auth = typeof headers.authorization === "string" ? headers.authorization : "";
    if (!auth.startsWith("Bearer ")) return null;
    const token = auth.slice(7);
    if (env.ADMIN_TOKEN && token === env.ADMIN_TOKEN) return "admin";
    return verifyUserToken(token, sessionSecret);
  };

  // Probes & Telemetry
  app.get("/health", async () => ({ ok: true })); // k8s probes only, never a load-test target
  app.get("/metrics", async (_req, reply) => {
    return reply.header("Content-Type", metrics.registry.contentType).send(await metrics.registry.metrics());
  });

  // Static frontend assets
  app.get("/assets/styles.css", async (_req, reply) =>
    reply.header("Content-Type", "text/css; charset=utf-8").header("Cache-Control", "public, max-age=300").send(stylesCss),
  );
  app.get("/assets/app.js", async (_req, reply) =>
    reply
      .header("Content-Type", "application/javascript; charset=utf-8")
      .header("Cache-Control", "public, max-age=300")
      .send(appJs),
  );

  // Website HTML Pages
  app.get("/", async (req, reply) => {
    const q = req.query as Record<string, string>;
    const pages = await store.listPages(12);
    return reply.header("Content-Type", "text/html; charset=utf-8").send(renderLanding(pages, q.ref));
  });

  app.get("/studio", async (_req, reply) => {
    return reply.header("Content-Type", "text/html; charset=utf-8").send(renderStudio());
  });

  const servePublicProfile = async (slug: string, reply: { code: (n: number) => typeof reply; header: (k: string, v: string) => typeof reply; send: (v: unknown) => unknown }) => {
    const page = await store.getPage(slug);
    if (!page) return reply.code(404).header("Content-Type", "text/html; charset=utf-8").send("<h1>404 — Creator page not found</h1>");
    return reply
      .header("Content-Type", "text/html; charset=utf-8")
      .header("Cache-Control", "public, max-age=30")
      .send(renderPublicPage(page));
  };

  app.get("/@:slug", async (req, reply) => servePublicProfile((req.params as { slug: string }).slug, reply));
  app.get("/p/:slug", async (req, reply) => servePublicProfile((req.params as { slug: string }).slug, reply));

  // Auth API
  app.post("/api/auth/register", async (req, reply) => {
    const b = AuthIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const user = await store.registerUser(b.data.email, hashPassword(b.data.password, sessionSecret));
    if (!user) return reply.code(409).send({ error: "email_taken" });
    metrics.emitLog("info", "creator_registered", { userId: user.id });
    return reply.code(201).send({ user, token: issueUserToken(user.id, sessionSecret) });
  });

  app.post("/api/auth/login", async (req, reply) => {
    const b = AuthIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const user = await store.verifyUser(b.data.email, hashPassword(b.data.password, sessionSecret));
    if (!user) return reply.code(401).send({ error: "invalid_credentials" });
    return { user, token: issueUserToken(user.id, sessionSecret) };
  });

  // Creator Pages & Links API
  app.get("/api/pages", async () => ({ pages: await store.listPages(20) }));

  app.get("/api/p/:slug", async (req, reply) => {
    return withSpan("store.getPage", { slug: (req.params as { slug: string }).slug }, async () => {
      const page = await store.getPage((req.params as { slug: string }).slug);
      if (!page) return reply.code(404).send({ error: "not_found" });
      return reply.header("Cache-Control", "public, max-age=30").send(page);
    });
  });

  app.post("/api/pages", async (req, reply) => {
    const userId = getBearerUser(req.headers);
    if (!userId) return reply.code(401).send({ error: "unauthorized" });
    const b = PageIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const ok = await store.createPage(b.data.slug, b.data.title, {
      bio: b.data.bio,
      locale: b.data.locale,
      theme: b.data.theme,
      ownerId: userId === "admin" ? undefined : userId,
    });
    return ok ? reply.code(201).send(b.data) : reply.code(409).send({ error: "slug_taken" });
  });

  app.patch("/api/pages/:slug", async (req, reply) => {
    if (!getBearerUser(req.headers)) return reply.code(401).send({ error: "unauthorized" });
    const b = PagePatch.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const updated = await store.updatePage((req.params as { slug: string }).slug, b.data);
    return updated ? updated : reply.code(404).send({ error: "not_found" });
  });

  app.post("/api/pages/:slug/links", async (req, reply) => {
    if (!getBearerUser(req.headers)) return reply.code(401).send({ error: "unauthorized" });
    const b = LinkIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const l = await store.addLink((req.params as { slug: string }).slug, b.data.label, b.data.url, {
      kind: b.data.kind,
      price_kzt: b.data.price_kzt,
    });
    return l ? reply.code(201).send(l) : reply.code(404).send({ error: "not_found" });
  });

  app.delete("/api/pages/:slug/links/:linkId", async (req, reply) => {
    if (!getBearerUser(req.headers)) return reply.code(401).send({ error: "unauthorized" });
    const params = req.params as { slug: string; linkId: string };
    const ok = await store.deleteLink(params.slug, params.linkId);
    return ok ? { deleted: true } : reply.code(404).send({ error: "not_found" });
  });

  app.get("/api/pages/:slug/analytics", async (req, reply) => {
    if (!getBearerUser(req.headers)) return reply.code(401).send({ error: "unauthorized" });
    const stats = await store.getAnalytics((req.params as { slug: string }).slug);
    return stats ? stats : reply.code(404).send({ error: "not_found" });
  });

  // Tracked Redirects
  app.get("/r/:id", async (req, reply) => {
    const q = req.query as Record<string, string>;
    const utm = q.utm_source ?? "direct";
    const url = await store.click((req.params as { id: string }).id, utm);
    if (!url) return reply.code(404).send({ error: "not_found" });
    metrics.linkClicks.inc({ utm_source: utm });
    return reply.redirect(url, 302);
  });

  // Lead Capture & Smoke-Test Intents
  app.post("/api/pages/:slug/leads", async (req, reply) => {
    const b = LeadIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const channel = b.data.channel ?? "email";
    const ok = await store.addLead((req.params as { slug: string }).slug, b.data.contact, channel);
    if (!ok) return reply.code(404).send({ error: "not_found" });
    metrics.leads.inc({ channel });
    await sendTelegramMessage(`New lead on @${(req.params as { slug: string }).slug} (${channel}): ${b.data.contact}`, env);
    return reply.code(201).send({ ok: true });
  });

  app.post("/api/intent", async (req, reply) => {
    const b = IntentIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const record = await store.recordIntent(b.data.plan, b.data.contact, b.data.source);
    return reply.code(201).send(record);
  });

  // External Integration 1: Gemini AI Bio Generator
  app.post("/api/ai/bio", async (req, reply) => {
    if (!getBearerUser(req.headers)) return reply.code(401).send({ error: "unauthorized" });
    const b = BioIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    return withSpan("integration.gemini.bio", { locale: b.data.locale }, async () => {
      const result = await generateCreatorBio(b.data, env);
      if (result.source === "fallback" && env.GEMINI_API_KEY) {
        metrics.externalApiErrors.inc({ integration: "gemini" });
      }
      return result;
    });
  });

  // External Integration 2: Kaspi/Card Checkout & Signed Idempotent Payment Webhook
  app.post("/api/checkout", async (req, reply) => {
    const b = CheckoutIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const page = await store.getPage(b.data.slug);
    if (!page) return reply.code(404).send({ error: "not_found" });
    return withSpan("integration.payments.checkout", { provider: b.data.provider }, async () => {
      const session = await createCheckoutSession(b.data, env);
      return reply.code(201).send(session);
    });
  });

  app.post("/webhooks/payments", async (req, reply) => {
    const raw = (req as unknown as { rawBody: string }).rawBody;
    const got = String(req.headers["x-signature"] ?? "");
    if (!verifyWebhookSignature(raw, got, env.WEBHOOK_SECRET ?? "")) {
      return reply.code(401).send({ error: "bad_signature" });
    }
    const b = PayIn.safeParse(req.body);
    if (!b.success) return reply.code(400).send({ error: "invalid" });
    const provider = b.data.provider ?? "kaspi";
    const fresh = await store.pay(b.data.id, b.data.link_id, b.data.amount, provider);
    metrics.payments.inc({ provider, status: fresh ? "paid" : "duplicate" });
    if (fresh) {
      metrics.emitLog("info", "payment_recorded", { eventId: b.data.id, amount: b.data.amount, provider });
      await sendTelegramMessage(`Payment received (${provider}): ${b.data.amount} KZT [${b.data.id}]`, env);
    }
    return reply.code(fresh ? 201 : 200).send({ duplicate: !fresh });
  });

  // External Integration 3: Telegram Bot Webhook (Phone Text/Voice -> Orchestrator)
  app.post("/api/integrations/telegram/webhook", async (req, reply) => {
    if (env.TELEGRAM_WEBHOOK_SECRET) {
      const secretHeader = String(req.headers["x-telegram-bot-api-secret-token"] ?? "");
      if (secretHeader !== env.TELEGRAM_WEBHOOK_SECRET) {
        return reply.code(401).send({ error: "unauthorized" });
      }
    }
    const command = parseTelegramUpdate(req.body);
    if (!command) return reply.code(400).send({ error: "unsupported_update" });
    const run = await runOrchestratorGraph({
      issueNumber: 6,
      source: command.kind === "voice" ? "telegram-voice" : "telegram-text",
      requester: command.username,
      requestText: command.text || `Voice command (${command.voiceFileId})`,
    });
    metrics.emitLog("info", "telegram_command_received", {
      kind: command.kind,
      username: command.username,
      runId: run.runId,
      finalState: run.finalState,
    });
    return reply.code(202).send({ accepted: true, command, run });
  });

  return app;
}
