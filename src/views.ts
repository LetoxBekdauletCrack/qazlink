import type { Page, PageSummary } from "./store.js";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
  <nav class="nav">
    <a class="brand" href="/">Qaz<span>Link</span>.kz</a>
    <div class="nav-links">
      <a href="/">Home</a>
      <a href="/studio">Creator Studio</a>
    </div>
  </nav>
  ${body}
  <script src="/assets/app.js" defer></script>
</body>
</html>`;
}

export function renderLanding(pages: PageSummary[], ref?: string): string {
  const cards = pages.length
    ? pages
        .map(
          (p) => `<a class="link-card" href="/@${esc(p.slug)}">
            <div><strong>${esc(p.title)}</strong> <small>/@${esc(p.slug)}</small><br><small class="sub">${esc(p.bio || "Kazakhstan Creator")}</small></div>
            <span class="price-pill">${p.linkCount} links</span>
          </a>`,
        )
        .join("")
    : `<p class="sub">No creator pages published yet — claim the first <code>@slug</code> on the left!</p>`;

  return layout(
    "QazLink — Creator Link-in-Bio & Kaspi Storefront for Kazakhstan",
    `<main class="container">
      <section class="hero">
        <span class="badge">Kazakhstan Creator Commerce Hub${ref ? ` • Invited by @${esc(ref)}` : ""}</span>
        <h1 id="hero-title">Единая ссылка и приём оплат для креаторов Казахстана</h1>
        <p id="hero-sub" class="sub">Ссылки, цифровые продукты, сбор заявок и честная UTM-аналитика в одном быстром профиле.</p>
        <div style="max-width:220px;margin-top:12px">
          <label for="landing-locale">Language / Тіл / Язык</label>
          <select id="landing-locale">
            <option value="ru" selected>Русский</option>
            <option value="kz">Қазақша</option>
            <option value="en">English</option>
          </select>
        </div>
      </section>

      <div class="grid">
        <section class="card">
          <h2>Claim your @slug</h2>
          <form id="claim-form">
            <label for="reg-email">Email</label>
            <input id="reg-email" type="email" required placeholder="creator@example.kz">
            <label for="reg-pass">Password (min 6 chars)</label>
            <input id="reg-pass" type="password" required minlength="6" placeholder="••••••••">
            <label for="reg-slug">Handle (3-30 lowercase chars)</label>
            <input id="reg-slug" required pattern="[a-z0-9-]{3,30}" placeholder="aiya-style">
            <label for="reg-title">Page Title</label>
            <input id="reg-title" required maxlength="80" placeholder="Aiya — Almaty Stylist">
            <button type="submit">Create My QazLink</button>
          </form>
          <div id="claim-msg" class="msg"></div>
        </section>

        <section class="card">
          <h2>Live Creators on QazLink</h2>
          ${cards}
        </section>
      </div>

      <section class="card">
        <h2>Pricing & Early Access (KZT)</h2>
        <label for="intent-contact">Your Email or @telegram to reserve</label>
        <input id="intent-contact" placeholder="@username or creator@mail.kz">
        <div class="grid" style="margin-top:14px">
          <div class="card">
            <h3>Start — 0 ₸</h3>
            <p class="sub">Unlimited links, /@slug page, UTM click counter.</p>
            <button type="button" class="btn-secondary" data-intent-plan="Start-0KZT">Start Free</button>
          </div>
          <div class="card">
            <h3>Pro — 4,900 ₸/mo</h3>
            <p class="sub">Kaspi checkout links, lead capture, Gemini AI bio copy.</p>
            <button type="button" data-intent-plan="Pro-4900KZT">Reserve Pro</button>
          </div>
          <div class="card">
            <h3>Studio — 14,900 ₸/mo</h3>
            <p class="sub">Custom .kz domain, team analytics, webhook automation.</p>
            <button type="button" class="btn-gold" data-intent-plan="Studio-14900KZT">Reserve Studio</button>
          </div>
        </div>
        <div id="intent-msg" class="msg"></div>
      </section>
    </main>`,
  );
}

export function renderPublicPage(page: Page): string {
  const initials = (page.title.trim()[0] || "Q").toUpperCase();
  const linkItems = page.links
    .map((l) => {
      const action =
        l.kind === "product" && l.price_kzt > 0
          ? `<button type="button" class="btn-gold" data-checkout-link="${esc(l.id)}" data-slug="${esc(page.slug)}" data-amount="${l.price_kzt}">Pay ${l.price_kzt} ₸</button>`
          : `<span class="price-pill">Open →</span>`;
      return `<div class="link-card">
        <div>
          <a href="/r/${esc(l.id)}?utm_source=profile"><strong>${esc(l.label)}</strong></a>
          ${l.kind === "product" ? `<br><small class="sub">Digital product • ${l.price_kzt} ₸</small>` : ""}
        </div>
        ${action}
      </div>`;
    })
    .join("");

  return layout(
    `${page.title} (@${page.slug}) — QazLink`,
    `<main class="narrow">
      <section class="card center">
        <div class="avatar">${esc(initials)}</div>
        <h1>${esc(page.title)}</h1>
        <p class="sub">@${esc(page.slug)}${page.bio ? ` — ${esc(page.bio)}` : ""}</p>
      </section>

      <section style="margin-top:18px">
        ${linkItems || `<div class="card center"><p class="sub">No links published yet.</p></div>`}
        <div id="checkout-msg" class="msg center"></div>
      </section>

      <section class="card" style="margin-top:18px">
        <h3>Leave your contact</h3>
        <form id="lead-form" data-slug="${esc(page.slug)}">
          <label for="lead-channel">Channel</label>
          <select id="lead-channel">
            <option value="telegram">Telegram</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
          <label for="lead-contact">Contact</label>
          <input id="lead-contact" required placeholder="@handle or +7 777 ...">
          <button type="submit">Send Request</button>
        </form>
        <div id="lead-msg" class="msg"></div>
      </section>

      <footer class="footer">
        Powered by <a href="/?ref=${esc(page.slug)}">QazLink.kz</a> — Create your own page
      </footer>
    </main>`,
  );
}

export function renderStudio(): string {
  return layout(
    "Creator Studio — QazLink",
    `<main id="studio-root" class="container">
      <h1>Creator Studio</h1>
      <div class="grid">
        <section class="card">
          <h2>1. Creator Account</h2>
          <form id="studio-auth-form">
            <label for="studio-email">Email</label>
            <input id="studio-email" type="email" required placeholder="creator@example.kz">
            <label for="studio-pass">Password</label>
            <input id="studio-pass" type="password" required minlength="6">
            <button type="submit">Sign In / Register</button>
          </form>
          <label for="studio-bearer">Or paste API Bearer Token</label>
          <input id="studio-bearer" placeholder="Bearer token">
          <button id="save-bearer" type="button" class="btn-secondary">Save Token</button>
          <div id="studio-auth-msg" class="msg"></div>
        </section>

        <section class="card">
          <h2>2. Page Profile & AI Bio</h2>
          <form id="page-form">
            <label for="studio-slug">Slug</label>
            <input id="studio-slug" required pattern="[a-z0-9-]{3,30}" placeholder="aiya">
            <button id="load-studio" type="button" class="btn-secondary">Load Analytics</button>
            <label for="studio-title">Display Title</label>
            <input id="studio-title" required placeholder="Aiya Studio">
            <label for="ai-niche">Niche (for Gemini AI Bio)</label>
            <input id="ai-niche" placeholder="SMM, Fitness, Kazakh crafts">
            <label for="studio-locale">Language</label>
            <select id="studio-locale">
              <option value="ru">Русский</option>
              <option value="kz">Қазақша</option>
              <option value="en">English</option>
            </select>
            <button id="ai-bio-btn" type="button" class="btn-gold">Generate AI Bio</button>
            <label for="studio-bio">Bio</label>
            <textarea id="studio-bio" rows="2" maxlength="240"></textarea>
            <button type="submit">Save Page</button>
          </form>
          <p style="margin-top:10px"><a id="preview-link" href="/">Open public page</a></p>
          <div id="page-msg" class="msg"></div>
        </section>
      </div>

      <div class="grid">
        <section class="card">
          <h2>3. Add Link or Digital Product</h2>
          <form id="link-form">
            <label for="link-label">Label</label>
            <input id="link-label" required placeholder="Kaspi Shop / Notion Guide">
            <label for="link-url">Destination HTTPS URL</label>
            <input id="link-url" type="url" required placeholder="https://example.kz/guide">
            <label for="link-kind">Type</label>
            <select id="link-kind">
              <option value="link">Tracked Link</option>
              <option value="product">Digital Product (KZT)</option>
            </select>
            <label for="link-price">Price (KZT, 0 for free link)</label>
            <input id="link-price" type="number" min="0" value="0">
            <button type="submit">Add Item</button>
          </form>
          <div id="link-msg" class="msg"></div>
          <div id="studio-links" style="margin-top:14px"></div>
        </section>

        <section class="card">
          <h2>4. Live Analytics & Attribution</h2>
          <div id="analytics-box" class="sub">Enter your slug and click Load Analytics.</div>
        </section>
      </div>
    </main>`,
  );
}
