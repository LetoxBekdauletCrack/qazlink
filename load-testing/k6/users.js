// Usage: TIER=10K BASE=https://api.example.kz SLUG=demo LINK=<uuid> k6 run load-testing/k6/users.js
// Little's Law: concurrent VUs = arrival rate (users/s) x (session time + think time). Fill real numbers in docs/load-testing/REPORT.md.
import http from "k6/http";
import { check, sleep } from "k6";

const TIERS = { "1K": 1000, "5K": 5000, "10K": 10000, "25K": 25000, "50K": 50000, "75K": 75000, "100K": 100000 };
const users = TIERS[__ENV.TIER || "1K"];
const rampUp = __ENV.RAMP || "2m";
const hold = __ENV.HOLD || "5m";
const base = __ENV.BASE || "http://localhost:3000";
const slug = __ENV.SLUG || "demo";
const link = __ENV.LINK || "";
const vus = (share) => Math.max(1, Math.round(users * share * (Number(__ENV.VU_RATIO) || 0.05)));

const scenario = (exec, share) => ({ executor: "ramping-vus", exec, startVUs: 0, stages: [{ duration: rampUp, target: vus(share) }, { duration: hold, target: vus(share) }, { duration: "30s", target: 0 }] });

export const options = {
  scenarios: { readers: scenario("reader", 0.85), clickers: scenario("clicker", 0.1), creators: scenario("creator", 0.05) },
  thresholds: { http_req_failed: ["rate<0.01"], http_req_duration: ["p(95)<500"] },
};

export function reader() { check(http.get(`${base}/api/p/${slug}`), { ok: (r) => r.status === 200 }); sleep(2 + Math.random() * 3); }
export function clicker() { if (link) http.get(`${base}/r/${link}?utm_source=k6`, { redirects: 0 }); sleep(3 + Math.random() * 4); }
export function creator() {
  const h = { headers: { "Content-Type": "application/json", Authorization: `Bearer ${__ENV.ADMIN_TOKEN}` } };
  http.post(`${base}/api/pages/${slug}/links`, JSON.stringify({ label: "k6", url: "https://example.kz" }), h);
  sleep(5 + Math.random() * 5);
}
