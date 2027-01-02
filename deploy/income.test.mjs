import assert from "node:assert/strict";
import { test } from "node:test";
import { incomeReport, incomeCsv, recordPayment, localMinute } from "../src/lib/income.ts";

const now = new Date("2027-01-01T09:00Z");
const item = {
  businessId: "client", id: "one", staffId: "a", staffName: "דנה", serviceId: "cut", price: 99.95,
  customerName: "דוגמה בלבד", date: "2027-01-01", startTime: "11:30", status: "confirmed", updatedAt: "v1",
};
const store = (...bookings) => ({
  businesses: [{ id: "client", staff: [{ id: "a", name: "דנה", isActive: false }, { id: "b", name: "אורי" }] }],
  services: [{ id: "cut", businessId: "client", name: "תספורת", price: 600 }], bookings,
});
const change = { businessId: "client", bookingId: "one", bookingUpdatedAt: "v1", revision: 0,
  action: "paid", paidOn: "2026-12-31", agorot: 9995 };
const report = (db, period, worker = "") => incomeReport(db, "client", period, worker, now);

test("Jerusalem calendar and local start minute across DST and year boundaries", () => {
  for (const [utc, local] of [
    ["2026-12-31T21:59Z", "2026-12-31 23:59"], ["2026-12-31T22:00Z", "2027-01-01 00:00"],
    ["2026-06-30T21:00Z", "2026-07-01 00:00"], ["2028-02-29T22:00Z", "2028-03-01 00:00"],
  ]) assert.equal(localMinute(new Date(utc)), local);
  const db = store(item, { ...item, id: "two", startTime: "11:00" });
  assert.equal(report(db, "2027-01").total.expected.count, 1);
  assert.equal(report(db, "2027-01").total.unpaid.count, 1);
});

test("all months, worker isolation, cancellations, completion and missing historical quotes", () => {
  const db = store(item,
    { ...item, id: "two", status: "completed", price: undefined },
    { ...item, id: "three", status: "cancelled" },
    { ...item, id: "four", staffId: "b", price: 72.05 },
    { ...item, id: "foreign", businessId: "other", price: 1000 });
  const year = report(db, "2027");
  assert.equal(year.months.length, 12);
  assert.equal(year.months[11].paid.count, 0);
  assert.equal(year.total.expected.agorot, 17200);
  assert.equal(year.total.cancelled, 1);
  assert.deepEqual(year.total.unpaid, { count: 1, unknown: 1, agorot: 0 });
  assert.equal(year.total.paid.count, 0);
  assert.equal(report(db, "2027", "a").total.expected.agorot, 9995);
  assert.equal(report(db, "2027", "unknown"), null);
  assert.equal(report(db, "2000").rows.length, 0);
  assert.equal(year.rows.length, 4);
});

test("advance payment is counted only on payment date, survives cancellation and corrects without double counting", () => {
  const db = store({ ...item });
  recordPayment(db, change, now);
  db.bookings[0].status = "cancelled";
  db.services[0].name = "שם חדש";
  const january = report(db, "2027-01");
  assert.equal(january.total.cancelled, 1);
  assert.equal(january.total.paid.count, 0);
  assert.equal(january.total.expected.count, 0);
  assert.equal(january.rows[0].category, "elsewhere");
  assert.equal(report(db, "2026").months[11].paid.agorot, 9995);
  assert.equal(report(db, "2026-12").rows[0].service, "תספורת");
  assert.throws(() => recordPayment(db, change, now));
  const correction = { ...change, revision: 1, paidOn: "2027-01-01" };
  assert.throws(() => recordPayment(db, correction, now));
  recordPayment(db, { ...correction, reason: "תיקון יום התשלום" }, now);
  assert.equal(report(db, "2026").total.paid.count, 0);
  assert.equal(report(db, "2027").total.paid.agorot, 9995);
  recordPayment(db, { ...change, action: "void", revision: 2, reason: "טעות" }, now);
  assert.equal(report(db, "2027").total.paid.count, 0);
  assert.equal(report(db, "2027").rows[0].history.length, 3);
  assert.throws(() => recordPayment(db, { ...change, revision: 3, reason: "בוטל" }, now));
});

test("unknown quote requires explicit amount, old bookings stay unchanged, partial and future payments rejected", () => {
  const db = store(item);
  for (const patch of [{ agorot: 100 }, { paidOn: "2027-01-02" }, { bookingUpdatedAt: "old" }]) {
    assert.throws(() => recordPayment(db, { ...change, ...patch }, now));
  }
  const legacy = store({ ...item, price: undefined });
  assert.throws(() => recordPayment(legacy, { ...change, agorot: 0 }, now));
  recordPayment(legacy, { ...change, agorot: 12345 }, now);
  assert.equal(report(legacy, "2026-12").total.paid.agorot, 12345);
  assert.equal(legacy.bookings[0].price, undefined);
});

test("Hebrew CSV quotes and neutralizes cells, excludes customers and audit reasons", () => {
  for (const formula of ["=1", "+1", "-1", "@A3", "\t\n=1", "\u200f ＝1", " ＋1"]) {
    const db = store({ ...item, staffName: formula });
    db.services[0].name = 'שירות, "מיוחד"';
    recordPayment(db, { ...change, reason: "פרטי" }, now);
    const csv = incomeCsv(report(db, "2026"), false);
    assert.ok(csv.startsWith("\uFEFF"));
    assert.match(csv, /"שירות, ""מיוחד""","'/);
    assert.doesNotMatch(csv, /דוגמה בלבד|פרטי/);
    assert.ok(csv.includes('"99.95"'));
    assert.equal(incomeCsv(report(db, "2026"), true).split("\r\n").length, 14);
  }
});

function apply(db, action, fields = {}) {
  const booking = db.bookings[0];
  recordPayment(db, { businessId: "client", bookingId: booking.id, bookingUpdatedAt: booking.updatedAt,
    revision: db.paymentLog?.length ?? 0, action, ...fields }, now);
}

test("one-tap completion uses Jerusalem today, never reprices, rejects repeats and preserves prepayments", () => {
  const db = store({ ...item, date: "2026-12-29" });
  apply(db, "completePaid");
  assert.equal(db.bookings[0].status, "completed");
  assert.equal(db.paymentLog[0].paidOn, "2027-01-01");
  assert.equal(report(db, "2027-01").total.net, 9995);
  assert.equal(report(db, "2026-12").total.net, 0);
  assert.throws(() => apply(db, "completePaid"));
  assert.throws(() => apply(db, "completeOnly"));
  assert.throws(() => apply(db, "void", { reason: "  " }));
  apply(db, "void", { reason: "סומן בטעות" });
  assert.equal(report(db, "2026-12").total.unpaid.count, 1);
  assert.equal(report(db, "2027-01").total.refunds.count, 0);
  assert.equal(db.paymentLog.length, 2);
  const prepaid = store({ ...item });
  recordPayment(prepaid, change, now);
  apply(prepaid, "completePaid");
  assert.equal(prepaid.bookings[0].status, "completed");
  assert.equal(prepaid.paymentLog.length, 1);
  assert.equal(report(prepaid, "2026-12").total.net, 9995);
  assert.equal(report(prepaid, "2027-01").total.net, 0);
});

test("unpaid, missing quote and future appointments never invent revenue", () => {
  const legacy = store({ ...item, price: undefined });
  assert.throws(() => apply(legacy, "completePaid"));
  assert.equal(legacy.bookings[0].status, "confirmed");
  assert.equal(legacy.paymentLog, undefined);
  apply(legacy, "completePaid", { agorot: 8050 });
  assert.equal(report(legacy, "2027").total.net, 8050);
  const db = store({ ...item });
  apply(db, "completeOnly");
  assert.equal(db.bookings[0].status, "completed");
  assert.equal(report(db, "2027").total.unpaid.count, 1);
  assert.equal(report(db, "2027").total.net, 0);
  const future = store({ ...item, date: "2027-01-02" });
  for (const action of ["completePaid", "completeOnly"]) assert.throws(() => apply(future, action));
  assert.equal(report(future, "2027").total.expected.count, 1);
  apply(future, "cancel");
  const totals = report(future, "2027").total;
  assert.deepEqual([totals.expected.count, totals.net, totals.unpaid.count, totals.cancelled], [0, 0, 0, 1]);
});

test("a refund across years retains the original gross, reports a numeric negative net and can be corrected", () => {
  const db = store({ ...item });
  recordPayment(db, change, now);
  assert.throws(() => apply(db, "cancel"));
  for (const refundedOn of [undefined, "2026-12-30", "2027-01-02"]) {
    assert.throws(() => apply(db, "cancel", { disposition: "refund", refundedOn }));
  }
  assert.equal(db.bookings[0].status, "confirmed");
  apply(db, "cancel", { disposition: "keep" });
  assert.equal(report(db, "2026-12").total.paid.count, 1);
  assert.equal(report(db, "2027").total.cancelled, 1);
  apply(db, "refund", { refundedOn: "2027-01-01" });
  assert.throws(() => apply(db, "refund", { refundedOn: "2027-01-01" }));
  const jan = report(db, "2027-01");
  assert.equal(jan.total.refunds.agorot, 9995);
  assert.equal(jan.months[0].net, -9995);
  assert.equal(jan.total.net, -9995);
  assert.equal(jan.total.paid.count, 0);
  assert.equal(report(db, "2026").total.net, 9995);
  for (const monthly of [true, false]) assert.match(incomeCsv(jan, monthly), /,-99\.95\r\n/);
  assert.throws(() => apply(db, "reverseRefund"));
  apply(db, "reverseRefund", { reason: "למעשה לא הוחזר" });
  assert.equal(report(db, "2027").total.refunds.count, 0);
  assert.equal(report(db, "2026").total.net, 9995);
  assert.deepEqual(db.paymentLog.map(e => e.action), ["paid", "retained", "refund", "reverseRefund"]);
});

test("reactivating and collecting again preserves closed cycles and original worker totals", () => {
  const db = store({ ...item });
  recordPayment(db, change, now);
  apply(db, "cancel", { disposition: "refund", refundedOn: "2027-01-01" });
  Object.assign(db.bookings[0], { status: "confirmed", staffId: "b", staffName: "אורי" });
  db.services = [];
  assert.equal(report(db, "2027", "b").total.expected.count, 1);
  apply(db, "completePaid");
  assert.equal(report(db, "2026", "a").total.net, 9995);
  assert.equal(report(db, "2027", "a").total.net, -9995);
  assert.equal(report(db, "2027", "b").total.net, 9995);
  const jan = report(db, "2027-01");
  assert.equal(jan.total.net, 0);
  assert.equal(jan.rows.length, 2);
  assert.equal(jan.rows.find(r => r.archived).service, "תספורת");
  assert.equal(jan.total.cancelled, 0);
});
