// This check owns its config, database and local server. It never connects to a deployment.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { localMinute, recordPayment } from "../src/lib/income.ts";

const dir = mkdtempSync(resolve(tmpdir(), "bookeasy-income-"));
const env = {
  ...process.env, CLIENT_CONFIG: resolve(dir, "example.json"), CLIENT_DB: resolve(dir, "example.sqlite"),
  CLIENT_DEPLOYMENT_ID: randomBytes(16).toString("hex"), OWNER_PASSWORD: randomBytes(24).toString("hex"),
  SITE_HOST: "test.example", HOSTNAME: "127.0.0.1", PORT: "34323", BOOKEASY_DATA_FILE: resolve(dir, "sample.json"),
};
const config = JSON.parse(readFileSync("deploy/business.example.json", "utf8"));
config.staff = [{ id: "one", name: "דנה" }, { id: "two", name: "תום", services: [{ serviceId: "service-0", price: 117 }] }];
writeFileSync(env.CLIENT_CONFIG, JSON.stringify(config));
const origin = "http://127.0.0.1:" + env.PORT;
const auth = { authorization: "Basic " + Buffer.from("owner:" + env.OWNER_PASSWORD).toString("base64") };
const trusted = { ...auth, origin: "https://test.example", "content-type": "application/json" };
const request = (path, options) => fetch(origin + path, options);
const path = "/api/admin/income";
const report = (extra = "") => request(path + "?businessId=client" + extra, { headers: auth });
const write = (data, headers = trusted, route = path, method = "POST") =>
  request(route, { method, headers, body: JSON.stringify(data) });
let server;

async function start(client = true) {
  server = spawn(process.execPath, [".next/standalone/server.js"], {
    env: client ? env : { ...env, CLIENT_CONFIG: "" }, stdio: "inherit",
  });
  for (let retry = 0; retry < 60; retry++) {
    await delay(200);
    if (server.exitCode !== null) throw new Error("Server stopped");
    const page = await request("/").catch(() => null);
    if (page?.ok) return;
  }
  throw new Error("Local server did not start");
}
async function stop() {
  if (server?.exitCode === null && !server.killed) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
  }
}

// Add synthetic historic rows to the disposable install while the server is stopped.
function exampleHistory(template, today) {
  const db = new DatabaseSync(env.CLIENT_DB);
  try {
    const data = JSON.parse(db.prepare("SELECT data FROM business").get().data);
    const year = Number(today.slice(0, 4)) - 1;
    const add = (id, date, price, status, paid) => {
      const booking = { ...template, id, date, price, status, customerName: "לקוח לדוגמה " + data.bookings.length,
        staffName: "דנה", staffId: "one", serviceId: "service-0", createdAt: date + "T06:00:00Z",
        updatedAt: date + "T08:00:00Z" };
      data.bookings.push(booking);
      if (paid) recordPayment(data, {
        businessId: "client", bookingId: id, bookingUpdatedAt: booking.updatedAt,
        revision: 0, paidOn: date, action: "paid", agorot: price * 100,
      }, new Date(date + "T12:00:00Z"));
    };
    for (let month = 1; month <= 12; month++) {
      for (let day = 1; day <= 3 + month * 7 % 11; day++) {
        const date = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
        add("past-" + date, date, day % 2 ? 90 : 120, "completed", true);
      }
    }
    add("legacy", year + "-12-26", undefined, "completed", false);
    add("today", today, 90, "completed", true);
    add("unpaid", today, 120, "completed", false);
    add("cancelled", today, 90, "cancelled", false);
    db.prepare("UPDATE business SET data=? WHERE id=1").run(JSON.stringify(data));
  } finally {
    db.close();
  }
}

try {
  await start();
  const today = localMinute(new Date()).slice(0, 10);
  const empty = await report();
  assert.equal(empty.status, 200);
  assert.match(empty.headers.get("cache-control"), /no-store/);
  assert.deepEqual((await empty.json()).rows, []);
  for (const suffix of ["", "&format=csv", "&format=months"]) {
    assert.equal((await request(path + "?businessId=client" + suffix)).status, 401);
  }
  assert.equal((await request(path + "?businessId=other", { headers: auth })).status, 400);
  assert.equal((await report("&staffId=not_here")).status, 404);
  assert.equal((await report("&period=2026-13")).status, 400);
  assert.equal((await report("&businessId=other")).status, 400);
  const first = new Date(today + "T12:00Z");
  first.setUTCDate(first.getUTCDate() + 7 - first.getUTCDay());
  const date = first.toISOString().slice(0, 10);
  const payload = { businessId: "client", serviceId: "service-0", date, startTime: "09:00",
    customerName: "נתוני בדיקה", customerPhone: "0000000000", paymentLog: [{action:"paid"}] };
  const book = staffId => write({ ...payload, staffId }, { "content-type": "application/json" }, "/api/bookings");
  const bookings = await Promise.all(["one","two"].map(book));
  assert.deepEqual(bookings.map(r => r.status), [201, 201]);
  const booking = (await bookings[1].json()).booking;
  assert.equal(booking.price, 117);
  assert.equal(booking.paymentLog, undefined);
  const month = "&period=" + date.slice(0, 7);
  assert.equal((await (await report(month)).json()).total.expected.agorot, 20700);
  const patch = await write({ price: 350 }, trusted, "/api/admin/services/service-0", "PATCH");
  assert.ok(patch.ok);
  assert.equal((await (await report(month + "&staffId=one")).json()).total.expected.agorot, 9000);

  const payment = { action: "paid", businessId: "client", bookingId: booking.id, revision: 0,
    bookingUpdatedAt: booking.updatedAt, paidOn: today, agorot: 11700 };
  assert.equal((await write(payment, {})).status, 401);
  assert.equal((await write(payment, auth)).status, 403);
  assert.equal((await write(payment, { ...trusted, origin: "https://other.example" })).status, 403);
  for (const patch of [{ businessId: "other" }, { paidOn: "2027-02-30" }, { action: "refund" }, { agorot: 10.5 }]) {
    assert.equal((await write({ ...payment, ...patch })).status, 400);
  }
  assert.equal((await write({ ...payment, agorot: 100 })).status, 409);
  assert.equal((await write({ ...payment, paidOn: date })).status, 409);
  assert.deepEqual((await Promise.all([write(payment), write(payment)])).map(r => r.status).sort(), [200, 409]);
  const backup = execFileSync(process.execPath, ["deploy/backup.mjs"], { env });
  const before = await (await report()).json();
  assert.equal(before.total.paid.agorot, 11700);
  assert.equal((await (await report(month)).json()).total.expected.agorot, 9000);
  const csv = await report("&format=csv");
  assert.match(csv.headers.get("content-type"), /text\/csv/);
  assert.match(csv.headers.get("cache-control"), /no-store/);
  const bytes = Buffer.from(await csv.arrayBuffer());
  assert.equal(bytes.subarray(0, 3).toString("hex"), "efbbbf");
  assert.doesNotMatch(bytes.toString(), /נתוני בדיקה|0000000000/);
  const undo = { businessId: "client", bookingId: booking.id, bookingUpdatedAt: booking.updatedAt,
    revision: 1, action: "void", reason: "synthetic correction" };
  assert.equal((await write(undo)).status, 200);
  assert.equal((await (await report()).json()).total.paid.count, 0);
  for (const route of ["/", "/b/studio", "/api/businesses/studio", "/api/businesses/client/slots?date=" + date + "&serviceId=service-0&staffId=two"]) {
    assert.doesNotMatch(await (await request(route)).text(), /synthetic correction|paymentLog|נתוני בדיקה|paidOn/);
  }
  await stop();
  await start();
  assert.equal((await (await report(month + "&staffId=two")).json()).rows[0].history.length, 2);
  await stop();
  execFileSync(process.execPath, ["deploy/restore.mjs"], { env, input: backup });
  await start();
  assert.deepEqual(await (await report()).json(), before);
  await stop();
  if (process.env.CHECK_INCOME_BROWSER === "1") {
    exampleHistory(booking, today);
    await start();
    const { checkIncome } = await import("./income.browser.mjs");
    await checkIncome(origin, env.OWNER_PASSWORD, today, date);
    await stop();
  }
  await start(false);
  assert.equal((await report()).status, 404);
  assert.equal((await write(payment)).status, 404);
  console.log("Income API, authentication, staff, concurrent edits, CSV, privacy, restart and restore passed");
} finally {
  await stop();
  rmSync(dir, { recursive: true, force: true });
}
