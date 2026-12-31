import assert from "node:assert/strict";
import { createRequire } from "node:module";

// Called only by check.mjs, with its throwaway SQLite database and sample owner.
export async function checkAccessibility(port, password, date) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const origin = "http://127.0.0.1:" + port;
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 844 }, hasTouch: width === 390, isMobile: width === 390,
        locale: "he-IL", reducedMotion: "reduce", httpCredentials: { username: "owner", password, origin },
      });
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const visit = path => page.goto(origin + path, { waitUntil: "networkidle" });
      const button = name => page.getByRole("button", { name, exact: true });
      const trigger = button("הגדרות נגישות");
      const focus = selector => page.waitForSelector(selector + ":focus");
      const fits = async () => assert.ok(await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
      await visit("/b/studio");
      await page.keyboard.press("Tab");
      await focus("#be-skip");
      await page.keyboard.press("Enter");
      await focus("#booking");
      const fontSize = () => page.locator("#booking-title").evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      const before = await fontSize();
      await trigger.press("Enter");
      await focus("#be-close");
      await button("הגדלת טקסט").press("Enter");
      assert.ok(await fontSize() > before);
      await page.getByRole("radio", { name: "כהה" }).press("Space");
      await button("ניווט מקלדת מודגש").press("Space");
      await page.keyboard.press("Escape");
      await focus("#be-access-toggle");
      await fits();
      await visit("/accessibility");
      await page.locator("html[data-be-color=dark][data-be-keyboard]").waitFor();
      assert.equal(await page.locator('a[href="tel:0500000000"]').count(), 1);
      await visit("/dashboard");
      await button("יומן").press("Enter");
      await page.locator("#dashboard-panel table").waitFor();
      await trigger.click();
      await button("הקראת טקסט").press("Enter");
      await focus("#be-back");
      assert.equal(await page.locator("#be-copy").count(), 0);
      await button("חזרה להגדרות").press("Enter");
      await focus("#be-reader");
      await button("איפוס הגדרות").press("Enter");
      await page.keyboard.press("Escape");
      await fits();
      await visit("/");
      assert.equal(await page.locator("html").getAttribute("data-be-color"), "original");
      const form = page.locator("#booking form");
      assert.equal(await page.locator("#booking-service").count(), 0);
      const next = form.getByRole("button", { name: "המשך לבחירת שירות" });
      await next.press("Enter");
      await focus("input[aria-invalid=true]");
      await form.getByLabel("שם מלא").fill("בדיקה בלבד");
      await form.locator("input[type=tel]").fill("123");
      await next.press("Enter");
      await focus("input[type=tel][aria-invalid=true]");
      await form.getByRole("alert").waitFor();
      await form.locator("input[type=tel]").fill("0500000000");
      await next.press("Enter");
      const service = page.locator("[aria-labelledby=booking-service] button").first();
      await service.press("Enter");
      assert.equal(await service.getAttribute("aria-pressed"), "true");
      await page.locator('#booking input[type=date]').fill(width === 390 ? date : new Date(Date.parse(date) + 7 * 86400000).toISOString().slice(0,10));
      const slot = button(width === 390 ? "12:00" : "09:00");
      await slot.press("Enter");
      assert.equal(await slot.getAttribute("aria-pressed"), "true");
      await button("עריכת פרטים").click();
      assert.equal(await form.locator("input[type=tel]").inputValue(), "0500000000");
      await next.click();
      await slot.waitFor();
      assert.equal(await slot.getAttribute("aria-pressed"), "true");
      await form.getByRole("button", { name: "קביעת תור" }).click();
      await page.getByRole("heading", { name: "התור נקבע בהצלחה" }).waitFor();
      await focus("h2[tabindex='-1']");
      await fits();
      assert.deepEqual(errors, []);
      console.log("Accessibility and booking checks passed at", width);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
