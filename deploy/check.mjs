import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const directory = mkdtempSync(resolve(tmpdir(), "bookeasy-"));
const password = randomBytes(24).toString("hex");
const env = {
  ...process.env,
  CLIENT_CONFIG: resolve("deploy/business.example.json"),
  CLIENT_DB: resolve(directory, "test.sqlite"),
  OWNER_PASSWORD: password,
  SITE_HOST: "test.example",
  HOSTNAME: "127.0.0.1",
  PORT: "34319",
};
const headers = { authorization: "Basic " + Buffer.from("owner:" + password).toString("base64") };
const request = (path, options) => fetch("http://127.0.0.1:" + env.PORT + path, options);
let server;

async function start() {
  server = spawn(process.execPath, [".next/standalone/server.js"], { env, stdio: "inherit" });
  for (let retry = 0; retry < 60; retry++) {
    await delay(250);
    if (server.exitCode !== null) throw new Error("Server stopped");
    const page = await request("/").catch(() => null);
    if (!page) continue;
    assert.equal(page.status, 200);
    assert.match(await page.text(), /סטודיו לדוגמה/);
    assert.match(await (await request("/b/studio")).text(), /סטודיו לדוגמה/);
    return;
  }
  throw new Error("Server failed to start");
}

async function stop() {
  if (server?.exitCode === null && !server.killed) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
  }
}

try {
  await start();
  for (const path of ["/dashboard", "/api/admin/summary"]) {
    assert.equal((await request(path)).status, 401);
    assert.equal((await request(path, { headers })).status, 200);
  }
  const day = new Date(Date.now() + 2 * 86400000);
  if (day.getUTCDay() === 6) day.setUTCDate(day.getUTCDate() + 1);
  const payload = {
    businessId: "client", serviceId: "service-0", date: day.toISOString().slice(0, 10),
    startTime: "09:00", customerName: "Private Example", customerPhone: "0501234567",
  };
  const book = (data) => request("/api/bookings", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data),
  });
  const attempts = await Promise.all([book(payload), book(payload)]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [201, 400]);
  const success = attempts.find(response => response.status === 201);
  assert.equal((await success.json()).booking.status, "confirmed");
  assert.equal((await book({ ...payload, date: "2000-01-01" })).status, 400);
  assert.equal((await book({ ...payload, startTime: "09:30" })).status, 400);
  const publicData = await (await request("/api/businesses/studio")).json();
  assert.equal("bookings" in publicData, false);
  assert.doesNotMatch(await (await request("/b/studio")).text(), /Private Example/);
  await stop();
  await start();
  const summary = await (await request("/api/admin/summary", { headers })).json();
  assert.equal(summary.bookings.length, 1);
  assert.equal(summary.bookings[0].status, "confirmed");
  const saved = execFileSync(process.execPath, ["deploy/backup.mjs"], { env });
  const change = (origin) => request("/api/admin/bookings/" + summary.bookings[0].id, {
    method: "PATCH", headers: { ...headers, origin, "content-type": "application/json" },
    body: JSON.stringify({ status: "cancelled" }),
  });
  assert.equal((await change("https://wrong.example")).ok, false);
  assert.equal((await change("https://test.example")).ok, true);
  assert.equal((await book(payload)).status, 201);
  await stop();
  execFileSync(process.execPath, ["deploy/restore.mjs"], { env, input: saved });
  await start();
  const restored = await (await request("/api/admin/summary", { headers })).json();
  assert.deepEqual(restored.bookings, summary.bookings);
  const staff = [
    { id: "first", name: "Dana", isActive: true },
    {
      id: "second", name: "Tom", isActive: true,
      services: [{ serviceId: "service-0", price: 117, durationMinutes: 60 }],
      hours: [{ dayOfWeek: day.getUTCDay(), isActive: true, startTime: "09:00", endTime: "11:00" }],
    },
  ];
  const saveTeam = (revision, members) => request("/api/admin/staff", {
    method: "PUT", headers: { ...headers, origin: "https://test.example", "content-type": "application/json" },
    body: JSON.stringify({ businessId: "client", staff: members, revision }),
  });
  assert.equal((await saveTeam(0, staff)).status, 200);
  assert.equal((await saveTeam(0, staff)).status, 400);
  const slotsFor = async id => {
    const query = new URLSearchParams({ date: payload.date, serviceId: payload.serviceId, staffId: id });
    return (await (await request("/api/businesses/client/slots?" + query)).json()).slots;
  };
  assert.equal((await slotsFor("first"))[0].available, false);
  assert.deepEqual((await slotsFor("second")).map(slot => slot.startTime), ["09:00", "09:30", "10:00"]);
  assert.match(await (await request("/")).text(), /אצל מי תרצו לקבוע/);
  assert.equal((await book(payload)).status, 400);
  assert.equal((await book({ ...payload, staffId: "first" })).status, 400);
  const second = { ...payload, staffId: "second" };
  assert.equal((await book({ ...second, serviceId: "service-1" })).status, 400);
  assert.equal((await book({ ...second, startTime: "10:30" })).status, 400);
  assert.equal((await book({ ...second, quotedPrice: 99 })).status, 400);
  const result = await book(second);
  assert.equal(result.status, 201);
  const booking = (await result.json()).booking;
  assert.equal(booking.staffName, "Tom");
  assert.equal(booking.price, 117);
  assert.equal(booking.endTime, "10:00");
  assert.equal(booking.status, "confirmed");
  assert.equal((await book({ ...second, startTime: "09:30" })).status, 400);
  const pair = await Promise.all(staff.map(member => book({ ...payload, startTime: "10:00", staffId: member.id })));
  assert.deepEqual(pair.map(response => response.status), [201, 201]);
  assert.equal((await saveTeam(1, [staff[0], { ...staff[1], isActive: false }])).status, 200);
  assert.deepEqual(await slotsFor("second"), []);
  assert.doesNotMatch(await (await request("/")).text(), /אצל מי תרצו לקבוע/);
  console.log("Client and staff checks passed");
} finally {
  await stop();
  rmSync(directory, { recursive: true, force: true });
}
