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
  <header class="topbar">
    <nav class="nav">
      <a class="brand" href="/">
        <span class="brand-mark">Q</span>
        <span>Qaz<span class="kz">Link</span>.kz</span>
      </a>
      <div class="nav-links">
        <a class="nav-pill" href="/">Home</a>
        <a class="nav-pill primary" href="/studio">Creator Studio</a>
      </div>
    </nav>
  </header>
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
            <div>
              <strong>${esc(p.title)}</strong> <small class="sub">/@${esc(p.slug)}</small>
              <br><small class="sub">${esc(p.bio || "Kazakhstan Creator Storefront")}</small>
            </div>
            <span class="price-pill">${p.linkCount} links →</span>
          </a>`,
        )
        .join("")
    : `<div class="link-card"><div><strong>Demo Creator</strong><br><small class="sub">Claim the first <code>@slug</code> on the left to publish your page live.</small></div><span class="price-pill">Ready</span></div>`;

  return layout(
    "QazLink — Creator Link-in-Bio & Kaspi Storefront for Kazakhstan",
    `<main class="container">
      <section class="hero-split">
        <div>
          <span class="badge">Kazakhstan Creator Commerce Hub${ref ? ` • Invited by @${esc(ref)}` : ""}</span>
          <h1 id="hero-title">Единая ссылка и приём оплат для креаторов Казахстана</h1>
          <p id="hero-sub" class="sub">Ссылки, цифровые продукты, сбор заявок и честная UTM-аналитика в одном быстром профиле.</p>
          <div class="pill-row">
            <span class="feature-pill">Kaspi &amp; Card Checkout</span>
            <span class="feature-pill">UTM Click Attribution</span>
            <span class="feature-pill">KZ / RU / EN AI Bio</span>
          </div>
          <div style="max-width:220px;margin-top:14px">
            <label for="landing-locale">Language / Тіл / Язык</label>
            <select id="landing-locale">
              <option value="ru" selected>Русский</option>
              <option value="kz">Қазақша</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        <div class="phone-frame" aria-hidden="true">
          <div class="phone-screen">
            <div class="phone-avatar">A</div>
            <strong>Aiya — Almaty Stylist</strong>
            <p class="sub" style="font-size:0.78rem;margin-top:4px">@aiya • Capsule guides &amp; 1:1</p>
            <div class="phone-btn"><span>Instagram Lookbook</span><span>→</span></div>
            <div class="phone-btn kaspi"><span>Spring Capsule PDF</span><span>4,900 ₸</span></div>
            <div class="phone-btn"><span>Book 1:1 via Telegram</span><span>→</span></div>
          </div>
        </div>
      </section>

      <div class="grid">
        <section class="card">
          <div class="step-head">
            <span class="step-num">1</span>
            <h2 style="margin:0">Claim your @slug in 30 seconds</h2>
          </div>
          <p class="sub">Create your creator account and launch directly into Studio.</p>
          <form id="claim-form">
            <label for="reg-email">Email</label>
            <input id="reg-email" type="email" required placeholder="creator@example.kz">
            <label for="reg-pass">Password (min 6 chars)</label>
            <input id="reg-pass" type="password" required minlength="6" placeholder="••••••••">
            <label for="reg-slug">Handle (3–30 lowercase chars)</label>
            <input id="reg-slug" required pattern="[a-z0-9-]{3,30}" placeholder="aiya-style">
            <label for="reg-title">Page Title</label>
            <input id="reg-title" required maxlength="80" placeholder="Aiya — Almaty Stylist">
            <button type="submit" style="width:100%">Create My QazLink →</button>
          </form>
          <div id="claim-msg" class="msg"></div>
        </section>

        <section class="card">
          <div class="step-head">
            <span class="step-num">2</span>
            <h2 style="margin:0">Live Creators on QazLink</h2>
          </div>
          <p class="sub" style="margin-bottom:14px">Public profiles served with sub-50ms caching and click attribution.</p>
          ${cards}
        </section>
      </div>

      <section class="card">
        <h2>Simple KZT Pricing &amp; Early Access</h2>
        <p class="sub">Start free with unlimited tracked links, or reserve Pro for Kaspi digital product checkout and AI copy.</p>
        <div style="max-width:420px">
          <label for="intent-contact">Your Email or @telegram to reserve</label>
          <input id="intent-contact" placeholder="@username or creator@mail.kz">
        </div>
        <div class="grid-3">
          <div class="card">
            <h3>Start</h3>
            <div class="price-tag">0 ₸ <span>/ mo</span></div>
            <p class="sub">Unlimited links, <code>/@slug</code> page, UTM click attribution.</p>
            <button type="button" class="btn-secondary" data-intent-plan="Start-0KZT" style="width:100%">Start Free</button>
          </div>
          <div class="card highlight">
            <span class="badge" style="margin-bottom:8px">Most Popular</span>
            <h3>Pro Creator</h3>
            <div class="price-tag">4,900 ₸ <span>/ mo</span></div>
            <p class="sub">Kaspi checkout links, lead capture, Gemini KZ/RU/EN bio.</p>
            <button type="button" data-intent-plan="Pro-4900KZT" style="width:100%">Reserve Pro</button>
          </div>
          <div class="card">
            <h3>Studio</h3>
            <div class="price-tag">14,900 ₸ <span>/ mo</span></div>
            <p class="sub">Custom <code>.kz</code> domain, Telegram alerts, webhook API.</p>
            <button type="button" class="btn-gold" data-intent-plan="Studio-14900KZT" style="width:100%">Reserve Studio</button>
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
          ? `<button type="button" class="btn-gold" style="margin-top:0" data-checkout-link="${esc(l.id)}" data-slug="${esc(page.slug)}" data-amount="${l.price_kzt}">Pay ${l.price_kzt} ₸</button>`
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
        <div class="profile-banner"></div>
        <div class="avatar">${esc(initials)}</div>
        <h1 style="font-size:1.6rem;margin:4px 0">${esc(page.title)}</h1>
        <p class="sub">@${esc(page.slug)}${page.bio ? ` — ${esc(page.bio)}` : ""}</p>
      </section>

      <section style="margin-top:18px">
        ${linkItems || `<div class="card center"><p class="sub">No links published yet.</p></div>`}
        <div id="checkout-msg" class="msg center"></div>
      </section>

      <section class="card" style="margin-top:18px">
        <h3>Leave your contact</h3>
        <p class="sub">Send a quick inquiry directly to the creator.</p>
        <form id="lead-form" data-slug="${esc(page.slug)}">
          <label for="lead-channel">Channel</label>
          <select id="lead-channel">
            <option value="telegram">Telegram</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
          <label for="lead-contact">Contact</label>
          <input id="lead-contact" required placeholder="@handle or +7 777 ...">
          <button type="submit" style="width:100%">Send Request</button>
        </form>
        <div id="lead-msg" class="msg"></div>
      </section>

      <footer class="footer">
        Powered by <a href="/?ref=${esc(page.slug)}"><strong>QazLink.kz</strong></a> — Create your own creator page
      </footer>
    </main>`,
  );
}

export function renderStudio(): string {
  return layout(
    "Creator Studio — QazLink",
    `<main id="studio-root" class="container">
      <div style="margin-bottom:20px">
        <span class="badge">Creator Workspace</span>
        <h1 style="margin-top:8px">Creator Studio</h1>
        <p class="sub">Manage your public <code>/@slug</code> storefront, generate KZ/RU/EN AI bio copy, and track UTM clicks &amp; KZT revenue.</p>
      </div>

      <div class="grid">
        <section class="card">
          <div class="step-head"><span class="step-num">1</span><h2 style="margin:0">Creator Account</h2></div>
          <form id="studio-auth-form">
            <label for="studio-email">Email</label>
            <input id="studio-email" type="email" required placeholder="creator@example.kz">
            <label for="studio-pass">Password</label>
            <input id="studio-pass" type="password" required minlength="6">
            <button type="submit" style="width:100%">Sign In / Register</button>
          </form>
          <label for="studio-bearer">Or paste API Bearer Token</label>
          <input id="studio-bearer" placeholder="Bearer token">
          <button id="save-bearer" type="button" class="btn-secondary">Save Token</button>
          <div id="studio-auth-msg" class="msg"></div>
        </section>

        <section class="card">
          <div class="step-head"><span class="step-num">2</span><h2 style="margin:0">Page Profile &amp; AI Bio</h2></div>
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
            <button type="submit" style="width:100%">Save Page</button>
          </form>
          <p style="margin-top:12px"><a id="preview-link" class="nav-pill primary" href="/">Open public page →</a></p>
          <div id="page-msg" class="msg"></div>
        </section>
      </div>

      <div class="grid">
        <section class="card">
          <div class="step-head"><span class="step-num">3</span><h2 style="margin:0">Add Link or Digital Product</h2></div>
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
            <button type="submit" style="width:100%">Add Item</button>
          </form>
          <div id="link-msg" class="msg"></div>
          <div id="studio-links" style="margin-top:16px"></div>
        </section>

        <section class="card">
          <div class="step-head"><span class="step-num">4</span><h2 style="margin:0">Live Analytics &amp; Attribution</h2></div>
          <div id="analytics-box" class="sub">Enter your slug and click Load Analytics.</div>
        </section>
      </div>
    </main>`,
  );
}
