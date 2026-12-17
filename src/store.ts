import pg from "pg";
import { randomUUID } from "node:crypto";

export type Link = {
  id: string;
  label: string;
  url: string;
  kind: "link" | "product";
  price_kzt: number;
  clicks: number;
};

export type Page = {
  slug: string;
  title: string;
  bio: string;
  locale: "kz" | "ru" | "en";
  theme: "steppe" | "almaty" | "astana";
  links: Link[];
};

export type PageSummary = {
  slug: string;
  title: string;
  bio: string;
  locale: "kz" | "ru" | "en";
  theme: "steppe" | "almaty" | "astana";
  linkCount: number;
};

export type PageAnalytics = {
  slug: string;
  totalClicks: number;
  byUtm: Record<string, number>;
  totalLeads: number;
  totalRevenueKzt: number;
  paymentCount: number;
  links: Link[];
};

export type UserRecord = { id: string; email: string };
export type IntentRecord = { id: number; plan: string; contact: string; source: string; at: string };

export interface Store {
  registerUser(email: string, passwordHash: string): Promise<UserRecord | null>;
  verifyUser(email: string, passwordHash: string): Promise<UserRecord | null>;
  listPages(limit?: number): Promise<PageSummary[]>;
  createPage(
    slug: string,
    title: string,
    opts?: { bio?: string; locale?: "kz" | "ru" | "en"; theme?: "steppe" | "almaty" | "astana"; ownerId?: string },
  ): Promise<boolean>;
  updatePage(
    slug: string,
    patch: { title?: string; bio?: string; locale?: "kz" | "ru" | "en"; theme?: "steppe" | "almaty" | "astana" },
  ): Promise<Page | null>;
  getPage(slug: string): Promise<Page | null>;
  addLink(
    slug: string,
    label: string,
    url: string,
    opts?: { kind?: "link" | "product"; price_kzt?: number },
  ): Promise<Link | null>;
  deleteLink(slug: string, linkId: string): Promise<boolean>;
  click(id: string, utm: string): Promise<string | null>;
  addLead(slug: string, contact: string, channel?: string): Promise<boolean>;
  pay(eventId: string, linkId: string, amount: number, provider?: string): Promise<boolean>;
  getAnalytics(slug: string): Promise<PageAnalytics | null>;
  recordIntent(plan: string, contact: string, source?: string): Promise<IntentRecord>;
}

/** Wraps any Store with a short-TTL read cache for public creator pages (invalidated on writes). */
export function cachedStore(inner: Store, ttlMs = 15_000): Store {
  const cache = new Map<string, { page: Page | null; expiresAt: number }>();
  const invalidate = (slug: string) => cache.delete(slug);
  const invalidateAll = () => cache.clear();

  return {
    registerUser: (e, p) => inner.registerUser(e, p),
    verifyUser: (e, p) => inner.verifyUser(e, p),
    listPages: (l) => inner.listPages(l),
    async createPage(slug, title, opts) {
      const ok = await inner.createPage(slug, title, opts);
      if (ok) invalidate(slug);
      return ok;
    },
    async updatePage(slug, patch) {
      const page = await inner.updatePage(slug, patch);
      invalidate(slug);
      return page;
    },
    async getPage(slug) {
      const hit = cache.get(slug);
      if (hit && hit.expiresAt > Date.now()) {
        return hit.page ? { ...hit.page, links: hit.page.links.map((l) => ({ ...l })) } : null;
      }
      const page = await inner.getPage(slug);
      cache.set(slug, { page, expiresAt: Date.now() + ttlMs });
      return page;
    },
    async addLink(slug, label, url, opts) {
      const link = await inner.addLink(slug, label, url, opts);
      if (link) invalidate(slug);
      return link;
    },
    async deleteLink(slug, linkId) {
      const ok = await inner.deleteLink(slug, linkId);
      if (ok) invalidate(slug);
      return ok;
    },
    async click(id, utm) {
      const url = await inner.click(id, utm);
      if (url) invalidateAll();
      return url;
    },
    addLead: (s, c, ch) => inner.addLead(s, c, ch),
    pay: (e, l, a, p) => inner.pay(e, l, a, p),
    getAnalytics: (s) => inner.getAnalytics(s),
    recordIntent: (p, c, s) => inner.recordIntent(p, c, s),
  };
}

export function memoryStore(): Store {
  const users = new Map<string, { id: string; email: string; passwordHash: string }>();
  const pages = new Map<string, Page>();
  const clickUtms = new Map<string, Record<string, number>>();
  const leadsByPage = new Map<string, Array<{ contact: string; channel: string; at: string }>>();
  const payments = new Map<string, { linkId: string; amount: number; provider: string }>();
  const intents: IntentRecord[] = [];

  return {
    async registerUser(email, passwordHash) {
      const key = email.toLowerCase();
      if (users.has(key)) return null;
      const u = { id: randomUUID(), email: key, passwordHash };
      users.set(key, u);
      return { id: u.id, email: u.email };
    },
    async verifyUser(email, passwordHash) {
      const u = users.get(email.toLowerCase());
      if (!u || u.passwordHash !== passwordHash) return null;
      return { id: u.id, email: u.email };
    },
    async listPages(limit = 20) {
      return Array.from(pages.values())
        .slice(0, limit)
        .map((p) => ({
          slug: p.slug,
          title: p.title,
          bio: p.bio,
          locale: p.locale,
          theme: p.theme,
          linkCount: p.links.length,
        }));
    },
    async createPage(slug, title, opts = {}) {
      if (pages.has(slug)) return false;
      pages.set(slug, {
        slug,
        title,
        bio: opts.bio ?? "",
        locale: opts.locale ?? "ru",
        theme: opts.theme ?? "steppe",
        links: [],
      });
      return true;
    },
    async updatePage(slug, patch) {
      const p = pages.get(slug);
      if (!p) return null;
      if (patch.title !== undefined) p.title = patch.title;
      if (patch.bio !== undefined) p.bio = patch.bio;
      if (patch.locale !== undefined) p.locale = patch.locale;
      if (patch.theme !== undefined) p.theme = patch.theme;
      return { ...p, links: [...p.links] };
    },
    async getPage(slug) {
      const p = pages.get(slug);
      return p ? { ...p, links: p.links.map((l) => ({ ...l })) } : null;
    },
    async addLink(slug, label, url, opts = {}) {
      const p = pages.get(slug);
      if (!p) return null;
      const l: Link = {
        id: randomUUID(),
        label,
        url,
        kind: opts.kind ?? "link",
        price_kzt: opts.price_kzt ?? 0,
        clicks: 0,
      };
      p.links.push(l);
      return { ...l };
    },
    async deleteLink(slug, linkId) {
      const p = pages.get(slug);
      if (!p) return false;
      const idx = p.links.findIndex((l) => l.id === linkId);
      if (idx === -1) return false;
      p.links.splice(idx, 1);
      return true;
    },
    async click(id, utm) {
      const source = utm || "direct";
      for (const p of pages.values()) {
        const l = p.links.find((x) => x.id === id);
        if (l) {
          l.clicks += 1;
          const map = clickUtms.get(p.slug) ?? {};
          map[source] = (map[source] ?? 0) + 1;
          clickUtms.set(p.slug, map);
          return l.url;
        }
      }
      return null;
    },
    async addLead(slug, contact, channel = "email") {
      if (!pages.has(slug)) return false;
      const list = leadsByPage.get(slug) ?? [];
      list.push({ contact, channel, at: new Date().toISOString() });
      leadsByPage.set(slug, list);
      return true;
    },
    async pay(eventId, linkId, amount, provider = "kaspi") {
      if (payments.has(eventId)) return false;
      payments.set(eventId, { linkId, amount, provider });
      return true;
    },
    async getAnalytics(slug) {
      const p = pages.get(slug);
      if (!p) return null;
      const linkIds = new Set(p.links.map((l) => l.id));
      let totalRevenueKzt = 0;
      let paymentCount = 0;
      for (const pay of payments.values()) {
        if (linkIds.has(pay.linkId)) {
          totalRevenueKzt += pay.amount;
          paymentCount += 1;
        }
      }
      return {
        slug: p.slug,
        totalClicks: p.links.reduce((sum, l) => sum + l.clicks, 0),
        byUtm: { ...(clickUtms.get(slug) ?? {}) },
        totalLeads: (leadsByPage.get(slug) ?? []).length,
        totalRevenueKzt,
        paymentCount,
        links: p.links.map((l) => ({ ...l })),
      };
    },
    async recordIntent(plan, contact, source = "landing") {
      const rec: IntentRecord = {
        id: intents.length + 1,
        plan,
        contact,
        source,
        at: new Date().toISOString(),
      };
      intents.push(rec);
      return rec;
    },
  };
}

export function pgStore(url: string, poolMax = 20): Store {
  const db = new pg.Pool({ connectionString: url, max: poolMax, idleTimeoutMillis: 10_000 });
  return cachedStore({
    async registerUser(email, passwordHash) {
      const r = await db.query(
        "insert into users(email,password_hash) values($1,$2) on conflict (email) do nothing returning id,email",
        [email.toLowerCase(), passwordHash],
      );
      return r.rows[0] ?? null;
    },
    async verifyUser(email, passwordHash) {
      const r = await db.query("select id,email from users where email=$1 and password_hash=$2", [
        email.toLowerCase(),
        passwordHash,
      ]);
      return r.rows[0] ?? null;
    },
    async listPages(limit = 20) {
      const r = await db.query(
        `select p.slug, p.title, p.bio, p.locale, p.theme, count(l.id)::int as "linkCount"
         from pages p left join links l on l.page_slug = p.slug
         group by p.slug order by p.created_at desc limit $1`,
        [limit],
      );
      return r.rows;
    },
    async createPage(slug, title, opts = {}) {
      const r = await db.query(
        "insert into pages(slug,title,bio,locale,theme,owner_id) values($1,$2,$3,$4,$5,$6) on conflict do nothing",
        [slug, title, opts.bio ?? "", opts.locale ?? "ru", opts.theme ?? "steppe", opts.ownerId ?? null],
      );
      return r.rowCount === 1;
    },
    async updatePage(slug, patch) {
      const cur = await this.getPage(slug);
      if (!cur) return null;
      await db.query(
        "update pages set title=$2, bio=$3, locale=$4, theme=$5 where slug=$1",
        [
          slug,
          patch.title ?? cur.title,
          patch.bio ?? cur.bio,
          patch.locale ?? cur.locale,
          patch.theme ?? cur.theme,
        ],
      );
      return this.getPage(slug);
    },
    async getPage(slug) {
      const p = await db.query("select slug,title,bio,locale,theme from pages where slug=$1", [slug]);
      if (!p.rows[0]) return null;
      const l = await db.query(
        "select id,label,url,kind,price_kzt,clicks from links where page_slug=$1 order by created_at",
        [slug],
      );
      return { ...p.rows[0], links: l.rows };
    },
    async addLink(slug, label, url, opts = {}) {
      const r = await db.query(
        "insert into links(page_slug,label,url,kind,price_kzt) select slug,$2,$3,$4,$5 from pages where slug=$1 returning id,label,url,kind,price_kzt,clicks",
        [slug, label, url, opts.kind ?? "link", opts.price_kzt ?? 0],
      );
      return r.rows[0] ?? null;
    },
    async deleteLink(slug, linkId) {
      const r = await db.query("delete from links where page_slug=$1 and id=$2", [slug, linkId]);
      return (r.rowCount ?? 0) > 0;
    },
    async click(id, utm) {
      const r = await db.query("update links set clicks=clicks+1 where id=$1 returning url", [id]);
      if (!r.rows[0]) return null;
      await db.query("insert into clicks(link_id,utm) values($1,$2)", [id, utm || "direct"]);
      return r.rows[0].url;
    },
    async addLead(slug, contact, channel = "email") {
      const r = await db.query(
        "insert into leads(page_slug,contact,channel) select slug,$2,$3 from pages where slug=$1",
        [slug, contact, channel],
      );
      return (r.rowCount ?? 0) === 1;
    },
    async pay(eventId, linkId, amount, provider = "kaspi") {
      const r = await db.query(
        "insert into payments(event_id,link_id,amount,provider) values($1,$2,$3,$4) on conflict do nothing",
        [eventId, linkId, amount, provider],
      );
      return r.rowCount === 1;
    },
    async getAnalytics(slug) {
      const page = await this.getPage(slug);
      if (!page) return null;
      const utmRes = await db.query(
        `select c.utm, count(*)::int as cnt
         from clicks c join links l on l.id = c.link_id
         where l.page_slug = $1 group by c.utm`,
        [slug],
      );
      const byUtm: Record<string, number> = {};
      for (const row of utmRes.rows) byUtm[row.utm] = row.cnt;
      const leadsRes = await db.query("select count(*)::int as cnt from leads where page_slug=$1", [slug]);
      const payRes = await db.query(
        `select coalesce(sum(p.amount),0)::int as revenue, count(p.event_id)::int as cnt
         from payments p join links l on l.id = p.link_id where l.page_slug = $1`,
        [slug],
      );
      return {
        slug,
        totalClicks: page.links.reduce((s, l) => s + l.clicks, 0),
        byUtm,
        totalLeads: leadsRes.rows[0]?.cnt ?? 0,
        totalRevenueKzt: payRes.rows[0]?.revenue ?? 0,
        paymentCount: payRes.rows[0]?.cnt ?? 0,
        links: page.links,
      };
    },
    async recordIntent(plan, contact, source = "landing") {
      const r = await db.query(
        "insert into intents(plan,contact,source) values($1,$2,$3) returning id,plan,contact,source,at",
        [plan, contact, source],
      );
      return { ...r.rows[0], at: new Date(r.rows[0].at).toISOString() };
    },
  });
}
