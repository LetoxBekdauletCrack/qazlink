import pg from "pg";
import { randomUUID } from "node:crypto";

export type Link = { id: string; label: string; url: string; clicks: number };
export type Page = { slug: string; title: string; links: Link[] };
export interface Store {
  createPage(slug: string, title: string): Promise<boolean>;
  getPage(slug: string): Promise<Page | null>;
  addLink(slug: string, label: string, url: string): Promise<Link | null>;
  click(id: string, utm: string): Promise<string | null>;
  pay(eventId: string, linkId: string, amount: number): Promise<boolean>;
}

export function memoryStore(): Store {
  const pages = new Map<string, Page>();
  const seen = new Set<string>();
  return {
    async createPage(slug, title) {
      if (pages.has(slug)) return false;
      pages.set(slug, { slug, title, links: [] });
      return true;
    },
    async getPage(slug) { return pages.get(slug) ?? null; },
    async addLink(slug, label, url) {
      const p = pages.get(slug);
      if (!p) return null;
      const l = { id: randomUUID(), label, url, clicks: 0 };
      p.links.push(l);
      return l;
    },
    async click(id) {
      for (const p of pages.values()) {
        const l = p.links.find((x) => x.id === id);
        if (l) { l.clicks++; return l.url; }
      }
      return null;
    },
    async pay(eventId) {
      if (seen.has(eventId)) return false;
      seen.add(eventId);
      return true;
    },
  };
}

export function pgStore(url: string): Store {
  const db = new pg.Pool({ connectionString: url, max: 10 });
  return {
    async createPage(slug, title) {
      const r = await db.query("insert into pages(slug,title) values($1,$2) on conflict do nothing", [slug, title]);
      return r.rowCount === 1;
    },
    async getPage(slug) {
      const p = await db.query("select slug,title from pages where slug=$1", [slug]);
      if (!p.rows[0]) return null;
      const l = await db.query("select id,label,url,clicks from links where page_slug=$1 order by created_at", [slug]);
      return { ...p.rows[0], links: l.rows };
    },
    async addLink(slug, label, url) {
      const r = await db.query(
        "insert into links(page_slug,label,url) select slug,$2,$3 from pages where slug=$1 returning id,label,url,clicks",
        [slug, label, url],
      );
      return r.rows[0] ?? null;
    },
    async click(id, utm) {
      const r = await db.query("update links set clicks=clicks+1 where id=$1 returning url", [id]);
      if (!r.rows[0]) return null;
      await db.query("insert into clicks(link_id,utm) values($1,$2)", [id, utm]);
      return r.rows[0].url;
    },
    async pay(eventId, linkId, amount) {
      const r = await db.query("insert into payments(event_id,link_id,amount) values($1,$2,$3) on conflict do nothing", [eventId, linkId, amount]);
      return r.rowCount === 1;
    },
  };
}
