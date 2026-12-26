import assert from "node:assert/strict";
import { createRequire } from "node:module";

// Run only against the disposable install and bookings owned by check.mjs.
export async function checkCalendar(port, password, date) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const origin = "http://127.0.0.1:" + port;
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 844 }, hasTouch: width === 390, isMobile: width === 390,
        timezoneId: "Pacific/Honolulu", locale: "he-IL", reducedMotion: "reduce",
        httpCredentials: { username: "owner", password, origin },
      });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await page.goto(origin + "/dashboard", { waitUntil: "networkidle" });
      const button = name => page.getByRole("button", { name, exact: true });
      const panel = page.getByRole("region", { name: "לוח המנהל" });
      const input = panel.getByLabel("תאריך היומן");
      const table = panel.getByRole("table", { name: "יומן התורים" });
      const worker = panel.getByLabel("סינון לפי עובד");
      await button("יומן").press("Enter");
      await table.waitFor();
      const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
      assert.equal(await input.inputValue(), today);
      await input.fill("2028-02-28");
      await button("יום הבא").press("Space");
      assert.equal(await input.inputValue(), "2028-02-29");
      await button("יום הבא").press("Enter");
      assert.equal(await input.inputValue(), "2028-03-01");
      await button("יום קודם").click();
      assert.equal(await input.inputValue(), "2028-02-29");
      await input.fill(date);
      await table.getByText("Tom", { exact: true }).first().waitFor();
      assert.equal(await table.getByText("09:00", { exact: true }).count(), 2);
      await worker.selectOption("second");
      await button("תורים").press("Enter");
      assert.equal(await button("תורים").getAttribute("aria-pressed"), "true");
      assert.equal(await table.locator("tbody tr").count(), 2);
      assert.match(await panel.locator("output").innerText(), /234/);
      await table.locator("summary").first().press("Enter");
      assert.match(await table.innerText(), /0501234567/);
      await button("שעות פנויות").click();
      await table.getByText("אין שעות פנויות ביום זה").waitFor();
      await worker.selectOption("first");
      await table.locator("summary").first().press("Enter");
      assert.match(await table.innerText(), /45 דק׳/);
      await button("כל היום").click();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await button("היום").click();
      await table.waitFor();
      assert.equal(await input.inputValue(), today);
      await button("הזמנות").click();
      await page.getByRole("heading", { name: "ניהול הזמנות" }).waitFor();
      assert.deepEqual(errors, []);
      await page.close();
      console.log("Calendar navigation, filters, details and keyboard passed at", width);
    }
  } finally {
    await browser.close();
  }
}
