import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";

async function ownerPage(browser, origin, password, width) {
  const context = await browser.newContext({
    viewport: { width, height: width >= 768 ? 1220 : 844 },
    locale: "he-IL", timezoneId: "Pacific/Honolulu", hasTouch: width < 768, isMobile: width < 768,
    reducedMotion: "reduce", httpCredentials: { username: "owner", password, origin },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  await page.route("**/*", async route => {
    const request = route.request();
    if (new URL(request.url()).origin !== origin) return route.abort();
    if (request.method() === "POST") {
      // Represent the test install's HTTPS origin on the loopback HTTP server.
      assert.equal(request.url(), origin + "/api/admin/income");
      assert.equal(request.headers().origin, origin);
      const response = await route.fetch({ headers: {
        origin: "https://test.example", authorization: "Basic " + Buffer.from("owner:" + password).toString("base64"),
      } });
      assert.equal(response.status(), 200, await response.text());
      return route.fulfill({ response });
    }
    return route.continue();
  });
  return { page, errors };
}

// Only invoked by income.check.mjs against its disposable owner account.
export async function checkIncome(origin, password, today, date) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const previous = String(Number(today.slice(0, 4)) - 1);
  const widths = [390, 1440, 320, 768];
  try {
    for (const width of widths) {
      const { page, errors } = await ownerPage(browser, origin, password, width);
      const button = name => page.getByRole("button", { name, exact: true });
      const view = page.getByRole("region", { name: "דוח הכנסות" });
      const ready = () => view.getByText("היסטוריית תורים", { exact: true }).waitFor();
      const save = async label => {
        await ready();
        if (label !== "payment") await page.evaluate(() => {
          const top = document.querySelector("#dashboard-panel").getBoundingClientRect().top + scrollY;
          window.scrollTo({ top: innerWidth < 1024 ? top - 16 : 0, behavior: "instant" });
        });
        await page.waitForTimeout(190);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (process.env.INCOME_SCREENSHOTS) {
          await page.screenshot({ path: join(process.env.INCOME_SCREENSHOTS, "BookEasy-" + label + "-" + width + ".png") });
        }
      };
      await page.goto(origin + "/dashboard", { waitUntil: "networkidle" });
      if (width === 390 || width === 1440) await button("הכנסות").click();
      else await button("הכנסות").press("Enter");
      await ready();
      assert.equal(await view.evaluate(el => getComputedStyle(el).direction), "rtl");
      await save("month");
      const staff = view.getByLabel("סינון הכנסות לפי עובד");
      await staff.selectOption("two");
      await ready();
      assert.equal(await view.locator("li").count(), 1);
      await staff.selectOption("");
      await ready();
      await button("שנה").press("Space");
      await button("שנה קודמת").click();
      await ready();
      await view.getByText(previous, { exact: true }).waitFor();
      await save("year");
      const download = page.waitForEvent("download");
      await view.getByRole("link", { name: /סיכום חודשי/ }).click();
      const downloadFile = await download;
      assert.equal(downloadFile.suggestedFilename(), "bookeasy-income-" + previous + "-months.csv");
      assert.equal(readFileSync(await downloadFile.path(), "utf8").split("\r\n").length, 14);
      await view.getByRole("button", { name: /דצמבר/ }).click();
      await ready();
      await view.getByText("מחיר חסר").waitFor();
      if (width === 390) {
        await view.locator("li").filter({ hasText: "מחיר חסר" }).getByRole("button").click();
        const legacy = page.getByRole("dialog");
        await legacy.getByRole("spinbutton").waitFor();
        assert.equal(await legacy.getByRole("spinbutton").inputValue(), "");
        await page.keyboard.press("Escape");
      }
      await button("חודש הבא").press("Enter");
      await ready();
      await button("חודש קודם").click();
      await ready();
      await view.getByText("מחיר חסר").waitFor();
      await button("החודש הנוכחי").click();
      await ready();
      const unpaid = view.locator("li").filter({ hasText: "לא שולם" }).getByRole("button");
      if (width === 390) await unpaid.click();
      else await unpaid.press("Enter");
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      await save("payment");
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await unpaid.evaluate(el => el === document.activeElement));
      if (width === 768) {
        await unpaid.click();
        await dialog.getByRole("button", { name: "סימון כשולם" }).click();
        await view.getByText("התשלום נשמר בדוח לפי תאריך התשלום").waitFor();
        await unpaid.waitFor({ state: "hidden" });
        const paid = view.locator("li").filter({ hasText: "120" }).getByRole("button");
        await paid.click();
        await dialog.getByLabel("תאריך התשלום בפועל").fill(previous + "-12-31");
        await button("שמירת תיקון").click();
        assert.ok(await dialog.getByLabel("סיבת התיקון").evaluate(el => !el.validity.valid));
        await dialog.getByLabel("סיבת התיקון").fill("תיקון מועד");
        await button("שמירת תיקון").click();
        await view.locator("li").filter({ hasText: "שולם בתקופה אחרת" }).waitFor();
        await paid.click();
        await dialog.getByText("תיקון מועד").waitFor();
        await dialog.getByLabel("ביטול סימון שגוי").check();
        await dialog.getByLabel("סיבת התיקון").fill("שגיאת בדיקה");
        await button("ביטול הסימון").click();
        await view.getByText("סימון התשלום בוטל", { exact:true }).waitFor();
        await unpaid.waitFor();
      }
      await button("שנה").click();
      await button("שנה הבאה").click();
      if (today.slice(0, 4) !== date.slice(0, 4)) await button("שנה הבאה").click();
      await view.getByText("אין תורים להצגה בבחירה הזו").waitFor();
      assert.deepEqual(errors, []);
      console.log("Income navigation, filters, export, history, keyboard and layout passed at", width);
      await page.context().close();
    }
  } finally {
    await browser.close();
  }
}

// All changes go through the running production build using the authenticated owner UI.
export async function checkDayBrowser(origin, password, today) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const width of [390, 1440]) {
      const { page, errors } = await ownerPage(browser, origin, password, width);
      const button = (name, root = page) => root.getByRole("button", { name, exact: true });
      const dialog = page.getByRole("dialog");
      const group = label => page.getByRole("group", { name: new RegExp("פעולות לתור של " + label + " " + width) });
      const action = (label, name) => button(name, group(label));
      const submit = async name => {
        await button(name, dialog).click();
        await dialog.waitFor({ state: "hidden" });
      };
      const reason = dialog.getByLabel("סיבת התיקון");
      const chooseDay = async () => {
        await button("יומן").press("Enter");
        await button("תורים").click();
      };
      await page.goto(origin + "/dashboard", { waitUntil: "networkidle" });
      await chooseDay();
      const quick = action("מהיר", "בוצע ושולם");
      await quick.waitFor();
      assert.equal(await page.getByLabel("תאריך היומן").inputValue(), today);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.ok((await quick.boundingBox()).height >= 44);
      const ledger = await page.context().newPage();
      ledger.setDefaultTimeout(6500);
      await ledger.goto(origin + "/dashboard", { waitUntil: "networkidle" });
      await button("הכנסות", ledger).click();
      await page.bringToFront();
      const net = amount => ledger.getByText(new RegExp("נטו בתקופה · [^0-9]*" + String(amount).replace(".", "[.]") + "(?![0-9.])")).waitFor();
      await net(0);
      if (width === 390) await quick.tap();
      else await quick.press("Space");
      await net(110);
      await action("מהיר", "תיקון תשלום").click();
      assert.equal(await dialog.getByLabel("תאריך התשלום בפועל").inputValue(), today);
      await dialog.getByLabel("תאריך התשלום בפועל").fill((Number(today.slice(0, 4)) - 1) + "-12-31");
      await reason.fill("תיקון מועד קבלה");
      await submit("שמירת תיקון");
      await net(0);
      await action("מהיר", "ביטול סימון שגוי").click();
      await dialog.getByText("תיקון מועד קבלה").waitFor();
      await button("ביטול הסימון", dialog).click();
      assert.ok(await reason.evaluate(input => !input.validity.valid));
      await reason.fill("רישום מוטעה");
      await submit("ביטול הסימון");
      await action("מהיר", "רישום תשלום").click();
      await dialog.getByText("רישום מוטעה").waitFor();
      await reason.fill("התקבל כעת");
      await submit("סימון כשולם");
      await net(110);
      await action("מהיר", "ביטול תור").click();
      await button("אישור ביטול התור", dialog).click();
      assert.ok(await dialog.getByLabel("התשלום נשאר בעסק").evaluate(input => !input.validity.valid));
      await dialog.getByLabel("התשלום נשאר בעסק").check();
      await submit("אישור ביטול התור");
      await group("מהיר").waitFor({ state: "hidden" });
      await net(110);
      await button("הכנסות").click();
      const history = page.locator("#dashboard-panel li").filter({ hasText: "מהיר " + width });
      await history.getByRole("button").click();
      await dialog.getByLabel("הכסף הוחזר במלואו").check();
      assert.equal(await dialog.getByLabel("תאריך ההחזר בפועל").inputValue(), today);
      await submit("רישום החזר מלא");
      await net(0);
      await history.getByText(/הוחזר במלואו/).waitFor();
      await history.getByRole("button").click();
      await reason.fill("החזר סומן בטעות");
      await submit("ביטול רישום ההחזר");
      await net(110);
      await history.getByText(/הוחזר במלואו/).waitFor({ state: "hidden" });
      await history.getByRole("button").click();
      await dialog.getByText("החזר סומן בטעות").waitFor();
      await dialog.getByLabel("הכסף הוחזר במלואו").check();
      await submit("רישום החזר מלא");
      await net(0);

      await chooseDay();
      await action("ביטול", "ביטול תור").click();
      await dialog.waitFor();
      assert.equal(await dialog.getByRole("radio").count(), 0);
      await button("סגירה", dialog).click();
      await action("ביטול", "ביטול תור").click();
      await submit("אישור ביטול התור");
      await group("ביטול").waitFor({ state: "hidden" });
      await action("ישן", "בוצע ושולם").click();
      await dialog.waitFor();
      assert.equal(await dialog.locator("input").count(), 1);
      await dialog.getByRole("spinbutton").fill("89.55");
      await submit("בוצע ושולם");
      await net("89.55");
      await action("ישן", "ביטול תור").click();
      await dialog.getByLabel("הכסף הוחזר במלואו").check();
      await submit("אישור ביטול התור");
      await net(0);
      await action("ללא", "בוצע ללא תשלום").click();
      await action("ללא", "רישום תשלום").waitFor();
      await action("ללא", "ביטול תור").click();
      await submit("אישור ביטול התור");
      await net(0);
      await button("הכנסות").click();
      const advance = page.locator("#dashboard-panel li").filter({ hasText: "מראש " + width });
      await advance.getByRole("button").click();
      await submit("סימון כשולם");
      await net(100);
      await chooseDay();
      await action("מראש", "סיום תור ששולם").click();
      await action("מראש", "סיום תור ששולם").waitFor({ state: "hidden" });
      await net(100);
      await button("הזמנות").click();
      await page.getByLabel(new RegExp("סטטוס הזמנה של מראש " + width)).selectOption("cancelled");
      await dialog.getByLabel("הכסף הוחזר במלואו").check();
      await submit("אישור ביטול התור");
      await net(0);
      assert.deepEqual(errors, []);
      await ledger.close();
      await page.context().close();
      console.log("Daily actions, corrections, both cancellation paths, refunds and live second tab passed at", width);
    }
  } finally {
    await browser.close();
  }
}
