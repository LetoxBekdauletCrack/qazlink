// Hybrid k6/browser + protocol real user-interaction simulation suite.
// Usage: TIER=10K BASE=https://qazlink.kz SLUG=demo k6 run load-testing/k6/browser-users.js
import { browser } from "k6/browser";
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

const tier = __ENV.TIER || "1K";
const users = TIERS[tier] || 1000;
const base = __ENV.BASE || "http://127.0.0.1:3000";
const slug = __ENV.SLUG || "demo";
const browserVUs = Math.max(1, Math.min(20, Math.round(users * 0.002)));
const protocolVUs = Math.max(5, Math.round(users * 0.05));

export const options = {
  scenarios: {
    realBrowserVisitors: {
      executor: "constant-vus",
      exec: "browserJourney",
      vus: browserVUs,
      duration: __ENV.HOLD || "2m",
      options: { browser: { type: "chromium" } },
    },
    protocolTraffic: {
      executor: "ramping-vus",
      exec: "protocolReader",
      startVUs: 0,
      stages: [
        { duration: __ENV.RAMP || "1m", target: protocolVUs },
        { duration: __ENV.HOLD || "2m", target: protocolVUs },
        { duration: "30s", target: 0 },
      ],
    },
  },
  thresholds: {
    browser_web_vital_lcp: ["p(95)<2500"],
    http_req_failed: ["rate<0.01"],
  },
};

export async function browserJourney() {
  const page = await browser.newPage();
  try {
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await page.selectOption("#landing-locale", "kz");
    await page.goto(`${base}/@${slug}`, { waitUntil: "networkidle" });
    await page.fill("#lead-contact", `@k6_${__VU}_${__ITER}`);
    await page.click('#lead-form button[type="submit"]');
    await page.waitForSelector("#lead-msg");
  } finally {
    await page.close();
  }
}

export function protocolReader() {
  const res = http.get(`${base}/api/p/${slug}`);
  check(res, { "cached api 200": (r) => r.status === 200 });
  sleep(2 + Math.random() * 2);
}
