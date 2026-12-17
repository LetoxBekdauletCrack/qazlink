// Protocol-level load simulation across 7 tiers (1K -> 100K users).
// Usage: TIER=10K BASE=https://api.qazlink.kz SLUG=demo LINK=<uuid> ADMIN_TOKEN=<tok> k6 run load-testing/k6/users.js
// Little's Law: concurrent VUs = arrival_rate (users/s) * (session_time + think_time).
import http from "k6/http";
import { check, sleep } from "k6";

const TIERS = {
  "1K": 1000,
  "5K": 5000,
  "10K": 10000,
  "25K": 25000,
  "50K": 50000,
  "75K": 75000,
  "100K": 100000,
};

const tierName = __ENV.TIER || "1K";
const users = TIERS[tierName] || 1000;
const rampUp = __ENV.RAMP || "2m";
const hold = __ENV.HOLD || "5m";
const base = __ENV.BASE || "http://127.0.0.1:3000";
const slug = __ENV.SLUG || "demo";
const link = __ENV.LINK || "";
const vuRatio = Number(__ENV.VU_RATIO) || 0.05;
const vus = (share) => Math.max(1, Math.round(users * share * vuRatio));

const scenario = (exec, share) => ({
  executor: "ramping-vus",
  exec,
  startVUs: 0,
  stages: [
    { duration: rampUp, target: vus(share) },
    { duration: hold, target: vus(share) },
    { duration: "30s", target: 0 },
  ],
});

export const options = {
  scenarios: {
    readers: scenario("reader", 0.60),
    clickers: scenario("clicker", 0.25),
    creators: scenario("creator", 0.10),
    checkoutFlow: scenario("checkout", 0.05),
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

export function reader() {
  const html = http.get(`${base}/@${slug}`);
  check(html, { "public page 200": (r) => r.status === 200 });
  const api = http.get(`${base}/api/p/${slug}`);
  check(api, { "api page 200": (r) => r.status === 200 });
  sleep(2 + Math.random() * 3);
}

export function clicker() {
  if (link) {
    const r = http.get(`${base}/r/${link}?utm_source=k6`, { redirects: 0 });
    check(r, { "redirect 302": (res) => res.status === 302 });
  }
  const lead = http.post(
    `${base}/api/pages/${slug}/leads`,
    JSON.stringify({ contact: `lead_${__VU}_${__ITER}@example.kz`, channel: "telegram" }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(lead, { "lead 201": (res) => res.status === 201 });
  sleep(3 + Math.random() * 4);
}

export function creator() {
  if (!__ENV.ADMIN_TOKEN) return;
  const h = { headers: { "Content-Type": "application/json", Authorization: `Bearer ${__ENV.ADMIN_TOKEN}` } };
  const res = http.post(
    `${base}/api/pages/${slug}/links`,
    JSON.stringify({ label: `k6-${__ITER}`, url: "https://example.kz" }),
    h,
  );
  check(res, { "add link 201": (r) => r.status === 201 });
  sleep(5 + Math.random() * 5);
}

export function checkout() {
  if (!link) return;
  const res = http.post(
    `${base}/api/checkout`,
    JSON.stringify({ slug, linkId: link, amount: 4900, provider: "kaspi" }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(res, { "checkout 201": (r) => r.status === 201 });
  sleep(4 + Math.random() * 4);
}
