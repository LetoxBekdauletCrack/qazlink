import { expect, test } from "@playwright/test";

test("creator signs up, builds storefront with AI bio & digital product, and captures buyer checkout & lead", async ({ page }) => {
  const slug = `creator-${Date.now().toString(36).slice(-5)}`;
  const email = `${slug}@qazlink.kz`;

  await page.goto("/");
  await expect(page.locator("#hero-title")).toBeVisible();

  await page.selectOption("#landing-locale", "kz");
  await expect(page.locator("#hero-title")).toContainText("Қазақстан");

  await page.fill("#reg-email", email);
  await page.fill("#reg-pass", "secret123");
  await page.fill("#reg-slug", slug);
  await page.fill("#reg-title", "Aiya Digital");
  await page.click('#claim-form button[type="submit"]');

  await page.waitForURL(new RegExp(`/studio\\?slug=${slug}`));
  await expect(page.locator("#studio-slug")).toHaveValue(slug);

  await page.fill("#studio-title", "Aiya Digital");
  await page.fill("#ai-niche", "SMM");
  await page.click("#ai-bio-btn");
  await expect(page.locator("#studio-bio")).not.toHaveValue("");
  await page.click('#page-form button[type="submit"]');
  await expect(page.locator("#page-msg")).toContainText(`/@${slug}`);

  await page.fill("#link-label", "Kaspi Guide PDF");
  await page.fill("#link-url", "https://example.kz/guide");
  await page.selectOption("#link-kind", "product");
  await page.fill("#link-price", "4900");
  await page.click('#link-form button[type="submit"]');
  await expect(page.locator("#studio-links")).toContainText("Kaspi Guide PDF");

  await page.goto(`/@${slug}`);
  await expect(page.locator("h1")).toContainText("Aiya Digital");
  await expect(page.locator("body")).toContainText("4900 ₸");

  await page.click("[data-checkout-link]");
  await expect(page.locator("#checkout-msg")).toContainText("4900 KZT");

  await page.selectOption("#lead-channel", "telegram");
  await page.fill("#lead-contact", "@almaty_buyer");
  await page.click('#lead-form button[type="submit"]');
  await expect(page.locator("#lead-msg")).toContainText("Saved!");
});
