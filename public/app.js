(function () {
  const TOKEN_KEY = "qazlink_token";
  const SLUG_KEY = "qazlink_slug";
  const getToken = () => localStorage.getItem(TOKEN_KEY) || "";
  const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);

  const I18N = {
    kz: {
      headline: "Қазақстан креаторларына арналған бірыңғай сілтеме және Kaspi-сатылым",
      sub: "Бір бетте барлық сілтемелер, цифрлық өнімдер, өтінім жинау және UTM-аналитика.",
    },
    ru: {
      headline: "Единая ссылка и приём оплат для креаторов Казахстана",
      sub: "Ссылки, цифровые продукты, сбор заявок и честная UTM-аналитика в одном быстром профиле.",
    },
    en: {
      headline: "Link-in-bio, digital checkout & UTM analytics for Kazakhstan creators",
      sub: "Ultra-fast creator storefront with Kaspi-ready checkout, lead capture, and click attribution.",
    },
  };

  function setMsg(el, text, isErr) {
    if (!el) return;
    el.textContent = text;
    el.className = isErr ? "msg err" : "msg";
  }

  async function api(path, opts = {}) {
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    const tok = getToken();
    if (tok && !headers.Authorization) headers.Authorization = "Bearer " + tok;
    const res = await fetch(path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed (" + res.status + ")");
    return data;
  }

  // Locale toggle on landing page
  const localeSelect = document.getElementById("landing-locale");
  if (localeSelect) {
    localeSelect.addEventListener("change", () => {
      const copy = I18N[localeSelect.value] || I18N.ru;
      const h1 = document.getElementById("hero-title");
      const sub = document.getElementById("hero-sub");
      if (h1) h1.textContent = copy.headline;
      if (sub) sub.textContent = copy.sub;
    });
  }

  // Landing: Signup + Claim @slug
  const claimForm = document.getElementById("claim-form");
  if (claimForm) {
    claimForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("claim-msg");
      const email = document.getElementById("reg-email").value.trim();
      const password = document.getElementById("reg-pass").value;
      const slug = document.getElementById("reg-slug").value.trim().toLowerCase();
      const title = document.getElementById("reg-title").value.trim();
      try {
        const auth = await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        setToken(auth.token);
        await api("/api/pages", {
          method: "POST",
          body: JSON.stringify({ slug, title, locale: localeSelect ? localeSelect.value : "ru" }),
        });
        localStorage.setItem(SLUG_KEY, slug);
        setMsg(msg, "Created /@" + slug + "! Opening Studio...", false);
        window.location.href = "/studio?slug=" + encodeURIComponent(slug);
      } catch (err) {
        setMsg(msg, err.message, true);
      }
    });
  }

  // Landing: Early access pricing intent capture
  document.querySelectorAll("[data-intent-plan]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const plan = btn.getAttribute("data-intent-plan");
      const contactInput = document.getElementById("intent-contact");
      const msg = document.getElementById("intent-msg");
      const contact = (contactInput && contactInput.value.trim()) || "anonymous@qazlink.kz";
      try {
        await api("/api/intent", {
          method: "POST",
          body: JSON.stringify({ plan, contact, source: "pricing-card" }),
        });
        setMsg(msg, "Reserved " + plan + " early access for " + contact, false);
      } catch (err) {
        setMsg(msg, err.message, true);
      }
    });
  });

  // Public Profile: Lead capture
  const leadForm = document.getElementById("lead-form");
  if (leadForm) {
    leadForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const slug = leadForm.getAttribute("data-slug");
      const msg = document.getElementById("lead-msg");
      const contact = document.getElementById("lead-contact").value.trim();
      const channel = document.getElementById("lead-channel").value;
      try {
        await api("/api/pages/" + encodeURIComponent(slug) + "/leads", {
          method: "POST",
          body: JSON.stringify({ contact, channel }),
        });
        leadForm.reset();
        setMsg(msg, "Saved! Creator will reach out via " + channel + ".", false);
      } catch (err) {
        setMsg(msg, err.message, true);
      }
    });
  }

  // Public Profile: Product checkout button
  document.querySelectorAll("[data-checkout-link]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const slug = btn.getAttribute("data-slug");
      const linkId = btn.getAttribute("data-checkout-link");
      const amount = Number(btn.getAttribute("data-amount"));
      const msg = document.getElementById("checkout-msg");
      try {
        const session = await api("/api/checkout", {
          method: "POST",
          body: JSON.stringify({ slug, linkId, amount, provider: "kaspi" }),
        });
        setMsg(
          msg,
          "Checkout ready (" + session.mode + "): " + session.eventId + " — " + session.amount + " KZT",
          false,
        );
      } catch (err) {
        setMsg(msg, err.message, true);
      }
    });
  });

  // Studio Page
  const studioRoot = document.getElementById("studio-root");
  if (studioRoot) {
    const params = new URLSearchParams(window.location.search);
    const slugInput = document.getElementById("studio-slug");
    const savedSlug = params.get("slug") || localStorage.getItem(SLUG_KEY) || "";
    if (slugInput && savedSlug) slugInput.value = savedSlug;

    const authForm = document.getElementById("studio-auth-form");
    const authMsg = document.getElementById("studio-auth-msg");
    if (authForm) {
      authForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("studio-email").value.trim();
        const password = document.getElementById("studio-pass").value;
        try {
          const data = await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
          });
          setToken(data.token);
          setMsg(authMsg, "Signed in!", false);
        } catch {
          try {
            const reg = await api("/api/auth/register", {
              method: "POST",
              body: JSON.stringify({ email, password }),
            });
            setToken(reg.token);
            setMsg(authMsg, "Account created & signed in!", false);
          } catch (err) {
            setMsg(authMsg, err.message, true);
          }
        }
      });
    }

    const tokenInput = document.getElementById("studio-bearer");
    const saveBearerBtn = document.getElementById("save-bearer");
    if (saveBearerBtn && tokenInput) {
      saveBearerBtn.addEventListener("click", () => {
        setToken(tokenInput.value.trim());
        setMsg(authMsg, "Bearer token saved in browser.", false);
      });
    }

    async function loadAnalytics(slug) {
      const box = document.getElementById("analytics-box");
      const list = document.getElementById("studio-links");
      const previewLink = document.getElementById("preview-link");
      if (!slug) return;
      localStorage.setItem(SLUG_KEY, slug);
      if (previewLink) {
        previewLink.href = "/@" + encodeURIComponent(slug);
        previewLink.textContent = "Open /@" + slug;
      }
      try {
        const data = await api("/api/pages/" + encodeURIComponent(slug) + "/analytics");
        if (box) {
          box.innerHTML =
            '<div class="stats">' +
            '<div class="stat"><strong>' + data.totalClicks + "</strong>Clicks</div>" +
            '<div class="stat"><strong>' + data.totalLeads + "</strong>Leads</div>" +
            '<div class="stat"><strong>' + data.totalRevenueKzt + " ₸</strong>Revenue</div>" +
            "</div>" +
            '<p class="sub">UTM sources: ' + JSON.stringify(data.byUtm) + "</p>";
        }
        if (list) {
          list.innerHTML = "";
          data.links.forEach((l) => {
            const row = document.createElement("div");
            row.className = "link-card";
            row.innerHTML =
              "<div><strong>" +
              l.label.replace(/</g, "&lt;") +
              "</strong><br><small>" +
              l.kind +
              (l.price_kzt ? " • " + l.price_kzt + " ₸" : "") +
              " • " +
              l.clicks +
              " clicks</small></div>";
            const del = document.createElement("button");
            del.className = "btn btn-danger";
            del.textContent = "Delete";
            del.addEventListener("click", async () => {
              await api("/api/pages/" + encodeURIComponent(slug) + "/links/" + encodeURIComponent(l.id), {
                method: "DELETE",
              });
              loadAnalytics(slug);
            });
            row.appendChild(del);
            list.appendChild(row);
          });
        }
      } catch (err) {
        if (box) box.textContent = "Analytics unavailable: " + err.message;
      }
    }

    const loadBtn = document.getElementById("load-studio");
    if (loadBtn) {
      loadBtn.addEventListener("click", () => loadAnalytics(slugInput.value.trim().toLowerCase()));
    }

    const bioBtn = document.getElementById("ai-bio-btn");
    if (bioBtn) {
      bioBtn.addEventListener("click", async () => {
        const msg = document.getElementById("page-msg");
        const slug = slugInput.value.trim().toLowerCase();
        const name = document.getElementById("studio-title").value.trim() || slug || "Creator";
        const niche = document.getElementById("ai-niche").value.trim() || "Digital Creator";
        const locale = document.getElementById("studio-locale").value;
        try {
          const out = await api("/api/ai/bio", {
            method: "POST",
            body: JSON.stringify({ name, niche, locale }),
          });
          document.getElementById("studio-bio").value = out.bio;
          setMsg(msg, "Generated bio via " + out.source, false);
        } catch (err) {
          setMsg(msg, err.message, true);
        }
      });
    }

    const pageForm = document.getElementById("page-form");
    if (pageForm) {
      pageForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = document.getElementById("page-msg");
        const slug = slugInput.value.trim().toLowerCase();
        const title = document.getElementById("studio-title").value.trim();
        const bio = document.getElementById("studio-bio").value.trim();
        const locale = document.getElementById("studio-locale").value;
        try {
          try {
            await api("/api/pages/" + encodeURIComponent(slug), {
              method: "PATCH",
              body: JSON.stringify({ title, bio, locale }),
            });
          } catch {
            await api("/api/pages", {
              method: "POST",
              body: JSON.stringify({ slug, title, bio, locale }),
            });
          }
          setMsg(msg, "Page /@" + slug + " saved!", false);
          loadAnalytics(slug);
        } catch (err) {
          setMsg(msg, err.message, true);
        }
      });
    }

    const linkForm = document.getElementById("link-form");
    if (linkForm) {
      linkForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = document.getElementById("link-msg");
        const slug = slugInput.value.trim().toLowerCase();
        const label = document.getElementById("link-label").value.trim();
        const url = document.getElementById("link-url").value.trim();
        const kind = document.getElementById("link-kind").value;
        const price_kzt = Number(document.getElementById("link-price").value || 0);
        try {
          await api("/api/pages/" + encodeURIComponent(slug) + "/links", {
            method: "POST",
            body: JSON.stringify({ label, url, kind, price_kzt }),
          });
          linkForm.reset();
          setMsg(msg, "Link added!", false);
          loadAnalytics(slug);
        } catch (err) {
          setMsg(msg, err.message, true);
        }
      });
    }

    if (savedSlug && getToken()) loadAnalytics(savedSlug);
  }
})();
