import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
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
  CLIENT_DEPLOYMENT_ID: randomBytes(16).toString("hex"),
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
  execFileSync(process.execPath, ["deploy/restore-isolation.mjs"], { stdio: "inherit" });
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
  const diaryPath = "/api/admin/calendar?businessId=client";
  async function calendar(date = payload.date) {
    const response = await request(diaryPath + "&date=" + date, { headers });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    const data = await response.json();
    assert.equal(data.date, date);
    return data;
  }
  assert.equal((await request(diaryPath)).status, 401);
  assert.equal((await request(diaryPath, { headers: { authorization: "Basic invalid" } })).status, 401);
  assert.equal((await request("/api/admin/calendar?businessId=other", { headers })).status, 404);
  assert.equal((await request(diaryPath + "&date=2026-02-30", { headers })).status, 400);
  const today = await (await request(diaryPath, { headers })).json();
  assert.equal(today.date, new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" }));
  const initial = await calendar();
  assert.equal(initial.rows[0].startTime, "09:00");
  assert.deepEqual(initial.rows[0].services.map(s => s.minutes), [45, 30]);
  assert.deepEqual(initial.rows.at(-1).services.map(s => s.minutes), [30]);
  const saturday = new Date(day);
  saturday.setUTCDate(day.getUTCDate() + 6 - day.getUTCDay());
  const closed = await calendar(saturday.toISOString().slice(0, 10));
  assert.equal(closed.closed, true);
  assert.deepEqual(closed.rows, []);
  assert.deepEqual((await calendar("2000-01-01")).rows, []);
  assert.deepEqual((await calendar("9999-12-31")).rows, []);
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
  const occupied = await calendar();
  assert.equal(occupied.rows[0].kind, "booked");
  assert.equal(occupied.rows[0].minutes, 45);
  assert.equal(occupied.rows[0].status, "confirmed");
  assert.equal(occupied.rows[1].startTime, "10:00");
  for (const path of ["/", "/api/businesses/studio", "/api/businesses/client/slots?date=" + payload.date + "&serviceId=service-0"]) {
    assert.doesNotMatch(await (await request(path)).text(), /Private Example|0501234567/);
  }
  await stop();
  await start();
  assert.deepEqual((await calendar()).rows, occupied.rows);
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
  assert.deepEqual((await calendar()).rows, initial.rows);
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
  const teamDay = await calendar();
  for (const startTime of ["09:00", "10:00"]) {
    const simultaneous = teamDay.rows.filter(row => row.startTime === startTime);
    assert.equal(simultaneous.length, 2);
    assert.ok(simultaneous.every(row => row.kind === "booked"));
    assert.deepEqual(simultaneous.map(row => row.staffId).sort(), ["first", "second"]);
    const tom = simultaneous.find(row => row.staffId === "second");
    assert.equal(tom.minutes, 60);
    assert.equal(tom.price, 117);
  }
  assert.equal(teamDay.rows.some(row => row.kind === "free" && row.staffId === "second"), false);
  if (process.env.CHECK_CALENDAR_BROWSER === "1") {
    const { checkCalendar } = await import("./calendar.browser.mjs");
    await checkCalendar(env.PORT, password, payload.date);
  }
  assert.equal((await saveTeam(1, [staff[0], { ...staff[1], isActive: false }])).status, 200);
  assert.deepEqual(await slotsFor("second"), []);
  assert.doesNotMatch(await (await request("/")).text(), /אצל מי תרצו לקבוע/);
  assert.equal((await calendar()).rows.filter(row => row.staffId === "second").length, 2);
  // Exercise persisted exceptions in this disposable SQLite fixture, with the server stopped.
  await stop();
  const db = new DatabaseSync(env.CLIENT_DB);
  try {
    const state = JSON.parse(db.prepare("SELECT data FROM business WHERE id=1").get().data);
    state.availabilityExceptions.push({
      id: "break", businessId: "client", type: "closed", date: payload.date, startTime: "11:30", endTime: "12:00",
    });
    db.prepare("UPDATE business SET data=? WHERE id=1").run(JSON.stringify(state));
  } finally {
    db.close();
  }
  await start();
  const interrupted = await calendar();
  assert.deepEqual(interrupted.rows.find(row => row.startTime === "11:00").services.map(s => s.minutes), [30]);
  assert.equal(interrupted.rows.find(row => row.startTime === "11:30").kind, "closed");
  assert.equal(interrupted.rows.find(row => row.startTime === "12:00").kind, "free");
  assert.equal((await slotsFor("first")).find(slot => slot.startTime === "11:00").available, false);
  if (process.env.CHECK_ACCESSIBILITY_BROWSER === "1") {
    const { checkAccessibility } = await import("./accessibility.browser.mjs");
    await checkAccessibility(env.PORT, password, payload.date);
  }
  // Managers can restore historical cancellations, but only with explicit
  // confirmation of a current scheduling exception and never across a conflict.
  const adminHeaders = { ...headers, origin: "https://test.example", "content-type": "application/json" };
  const changeStatus = (id, status, confirmation, requestHeaders = adminHeaders) =>
    request("/api/admin/bookings/" + id, {
      method: "PATCH", headers: requestHeaders, body: JSON.stringify({ status, confirmation }),
    });
  const getBooking = async id =>
    (await (await request("/api/admin/bookings", { headers })).json()).bookings.find(b => b.id === id);
  const patchService = (id, patch) => request("/api/admin/services/" + id, {
    method: "PATCH", headers: adminHeaders, body: JSON.stringify(patch),
  });
  assert.equal((await changeStatus(booking.id, "confirmed")).status, 200); // unchanged, disabled employee
  assert.deepEqual(await getBooking(booking.id), booking);
  assert.equal((await changeStatus(booking.id, "cancelled")).status, 200);
  const disabled = await getBooking(booking.id);
  assert.equal((await changeStatus(booking.id, "confirmed")).status, 400);
  assert.deepEqual(await getBooking(booking.id), disabled);
  assert.equal((await saveTeam(2, staff)).status, 200);
  assert.equal((await changeStatus(booking.id, "confirmed")).status, 200); // original slot free
  assert.equal((await getBooking(booking.id)).price, 117);
  assert.equal((await changeStatus(booking.id, "cancelled")).status, 200);

  const laterTeam = [staff[0], { ...staff[1], hours: [{ ...staff[1].hours[0], startTime: "12:00", endTime: "14:00" }] }];
  assert.equal((await saveTeam(3, laterTeam)).status, 200);
  const historical = await getBooking(booking.id);
  const warn = await changeStatus(booking.id, "confirmed");
  assert.equal(warn.status, 409);
  const warning = await warn.json();
  assert.match(warning.error, /שעות העבודה/);
  assert.match(warning.confirmation, /^[a-f0-9]{64}$/);
  assert.deepEqual(await getBooking(booking.id), historical);
  assert.equal((await book(second)).status, 400); // public cannot override
  assert.equal((await changeStatus(booking.id, "confirmed", warning.confirmation, { origin: "https://test.example", "content-type": "application/json" })).status, 401);
  assert.equal((await changeStatus(booking.id, "confirmed", warning.confirmation, { ...adminHeaders, origin: "https://wrong.example" })).status, 400);
  // A changed schedule invalidates the old confirmation, even when still outside hours.
  const shiftedTeam = [staff[0], { ...laterTeam[1], hours: [{ ...laterTeam[1].hours[0], startTime: "12:30" }] }];
  assert.equal((await saveTeam(4, shiftedTeam)).status, 200);
  const stale = await changeStatus(booking.id, "confirmed", warning.confirmation);
  assert.equal(stale.status, 409);
  const fresh = await stale.json();
  assert.notEqual(fresh.confirmation, warning.confirmation);
  assert.equal((await changeStatus(booking.id, "confirmed", fresh.confirmation)).status, 200);
  const reactivated = await getBooking(booking.id);
  assert.deepEqual({ ...reactivated, status: historical.status, updatedAt: historical.updatedAt }, historical);
  assert.ok((await calendar()).rows.some(row => row.id === booking.id && row.kind === "booked"));
  assert.equal((await changeStatus(booking.id, "confirmed")).status, 200);

  // A valid public slot and a restore racing for it cannot both succeed.
  assert.equal((await changeStatus(booking.id, "cancelled")).status, 200);
  assert.equal((await saveTeam(5, staff)).status, 200);
  const race = await Promise.all([changeStatus(booking.id, "confirmed"), book(second)]);
  assert.equal(race.filter(response => response.ok).length, 1);
  const winner = await race[race[0].ok ? 0 : 1].json();
  assert.equal((await changeStatus(winner.booking.id, "cancelled")).status, 200);

  // Ineligible employees and services cannot be restored with an old token.
  const unqualified = [staff[0], { ...staff[1], services: [{ serviceId: "service-1" }] }];
  assert.equal((await saveTeam(6, unqualified)).status, 200);
  assert.equal((await changeStatus(booking.id, "confirmed", fresh.confirmation)).status, 400);
  const longer = [staff[0], { ...staff[1], services: [{ ...staff[1].services[0], durationMinutes: 90 }] }];
  assert.equal((await saveTeam(7, longer)).status, 200);
  assert.equal((await changeStatus(booking.id, "confirmed", fresh.confirmation)).status, 400);
  const shorter = [staff[0], { ...staff[1], services: [{ ...staff[1].services[0], durationMinutes: 30 }] }];
  assert.equal((await saveTeam(8, shorter)).status, 200);
  const changedDuration = await changeStatus(booking.id, "confirmed");
  assert.equal(changedDuration.status, 409);
  const durationWarning = await changedDuration.json();
  assert.match(durationWarning.error, /משך השירות השתנה/);
  assert.equal((await changeStatus(booking.id, "confirmed", durationWarning.confirmation)).status, 200);
  assert.equal((await getBooking(booking.id)).endTime, "10:00");
  assert.equal((await changeStatus(booking.id, "completed")).status, 200);
  assert.equal((await patchService("service-0", { isActive: false })).status, 200);
  assert.equal((await changeStatus(booking.id, "confirmed", durationWarning.confirmation)).status, 400);
  assert.equal((await patchService("service-0", { isActive: true })).status, 200);

  // Add only synthetic historic bookings and exceptions to the disposable test DB.
  await stop();
  const historyDb = new DatabaseSync(env.CLIENT_DB);
  try {
    const state = JSON.parse(historyDb.prepare("SELECT data FROM business WHERE id=1").get().data);
    const base = { ...historical, status: "cancelled", staffId: "first", staffName: "Dana", serviceId: "service-1", startTime: "11:30", endTime: "12:00" };
    state.bookings.push({ ...base, id: "closed-history" }, { ...base, id: "past-history", date: "2000-01-01" },
      { ...base, id: "overlap-history" });
    const removed = { ...state.services.find(s => s.id === "service-1"), id: "removed-service" };
    state.services.push(removed);
    state.bookings.push({ ...base, id: "removed-history", serviceId: removed.id });
    historyDb.prepare("UPDATE business SET data=? WHERE id=1").run(JSON.stringify(state));
  } finally { historyDb.close(); }
  await start();
  assert.equal((await changeStatus("past-history", "confirmed", fresh.confirmation)).status, 400);
  assert.equal((await request("/api/admin/services/removed-service", { method: "DELETE", headers: adminHeaders })).status, 200);
  assert.equal((await changeStatus("removed-history", "confirmed", fresh.confirmation)).status, 400);
  const closureWarning = await changeStatus("closed-history", "confirmed");
  assert.equal(closureWarning.status, 409);
  const closure = await closureWarning.json();
  assert.match(closure.error, /סומן כסגור/);
  const otherWarning = await changeStatus("overlap-history", "confirmed", closure.confirmation);
  assert.equal(otherWarning.status, 409); // token bound to a different booking
  const overlapConfirmation = (await otherWarning.json()).confirmation;
  assert.equal((await changeStatus("closed-history", "confirmed", closure.confirmation)).status, 200);
  const blocked = await changeStatus("overlap-history", "confirmed", overlapConfirmation);
  assert.equal(blocked.status, 400); // never duplicate, even with current warning token
  assert.equal((await getBooking("overlap-history")).status, "cancelled");
  assert.equal((await getBooking("past-history")).status, "cancelled");
  assert.equal((await getBooking("removed-history")).status, "cancelled");
  assert.equal((await getBooking("closed-history")).status, "confirmed");
  assert.ok((await calendar()).rows.some(row => row.id === "closed-history" && row.kind === "booked"));
  console.log("Admin reactivation checks passed: warning, stale token, authentication, eligibility, historical snapshot, collision and race");
  console.log("Client, staff and calendar checks passed");
} finally {
  await stop();
  rmSync(directory, { recursive: true, force: true });
}
