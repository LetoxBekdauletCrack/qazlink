import { build } from "../dist/server.js";
import { cachedStore, memoryStore } from "../dist/store.js";

const env = {
  ADMIN_TOKEN: "bench-token",
  SESSION_SECRET: "bench-session",
  WEBHOOK_SECRET: "bench-webhook",
  RATE_LIMIT_MAX: "500000",
  APP_ENV: "load-smoke",
  APP_VERSION: "0.2.0",
};

// Disable verbose request logs during benchmark
const store = cachedStore(memoryStore(), 15_000);
await store.createPage("demo", "Demo Creator", { bio: "Load test storefront", locale: "kz" });
const link = await store.addLink("demo", "Kaspi Guide", "https://example.kz/guide", {
  kind: "product",
  price_kzt: 4900,
});

const app = build(store, env);
app.log.level = "silent";
const address = await app.listen({ port: 0, host: "127.0.0.1" });

const concurrency = 50;
const totalRequests = 1500;
const latencies = [];
let errors = 0;

const start = performance.now();
let issued = 0;

async function worker() {
  while (true) {
    const idx = issued++;
    if (idx >= totalRequests) break;
    const t0 = performance.now();
    try {
      const mod = idx % 10;
      let res;
      if (mod < 6) {
        res = await fetch(`${address}/api/p/demo`);
      } else if (mod < 8) {
        res = await fetch(`${address}/@demo`);
      } else if (mod === 8 && link) {
        res = await fetch(`${address}/r/${link.id}?utm_source=bench`, { redirect: "manual" });
      } else {
        res = await fetch(`${address}/api/pages/demo/leads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contact: `@u${idx}`, channel: "telegram" }),
        });
      }
      if (res.status >= 400) errors += 1;
      await res.arrayBuffer();
    } catch {
      errors += 1;
    } finally {
      latencies.push(performance.now() - t0);
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
const elapsedSec = (performance.now() - start) / 1000;
latencies.sort((a, b) => a - b);
const pct = (p) => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))].toFixed(2);

console.log(
  JSON.stringify(
    {
      concurrency,
      totalRequests,
      elapsedSec: Number(elapsedSec.toFixed(2)),
      rps: Math.round(totalRequests / elapsedSec),
      p50Ms: Number(pct(0.5)),
      p95Ms: Number(pct(0.95)),
      p99Ms: Number(pct(0.99)),
      errorRatePct: Number(((errors / totalRequests) * 100).toFixed(2)),
    },
    null,
    2,
  ),
);

await app.close();
