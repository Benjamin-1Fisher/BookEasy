import type { Booking, BookeasyStore, PaymentEntry } from "./types";

export type PaymentChange = {
  businessId: "client";
  bookingId: string;
  revision: number;
  bookingUpdatedAt: string;
  reason?: string;
} & (
  | { action: "paid"; paidOn: string; agorot: number }
  | { action: "void" | "reverseRefund" | "completeOnly" }
  | { action: "completePaid"; agorot?: number }
  | { action: "cancel"; disposition?: "keep" | "refund"; refundedOn?: string }
  | { action: "refund"; refundedOn: string }
);

export class PaymentError extends Error {}

const israel = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit",
  hourCycle: "h23", hour: "2-digit", minute: "2-digit",
});

export function localMinute(now: Date) {
  return israel.format(now);
}

// Round the stored quote once at currency precision. Never reprice a historic booking.
export function quoteAgorot(booking: Booking) {
  if (booking.price == null || !Number.isFinite(booking.price) || booking.price < 0) return null;
  return Math.round(booking.price * 100 + 1e-8);
}

function serviceName(store: BookeasyStore, booking: Booking) {
  return store.services.find(s => s.businessId === booking.businessId && s.id === booking.serviceId)?.name ?? "שירות שהוסר";
}

export function isPaid(entry?: PaymentEntry) {
  return entry && entry.action !== "void" && entry.action !== "refund" ? entry : null;
}

// The legacy status API must not silently cancel a paid booking. The owner must
// choose the disposition of the money in the same transaction as the cancellation.
export function requireCancellationChoice(store: BookeasyStore, booking: Booking) {
  if (booking.status !== "cancelled") return;
  const last = store.paymentLog?.findLast(e => e.bookingId === booking.id && e.businessId === booking.businessId);
  if (isPaid(last)) throw new PaymentError("יש לבחור מה קרה לתשלום בעת ביטול התור");
}

// Called under the installation's existing BEGIN IMMEDIATE write lock.
export function recordPayment(store: BookeasyStore, change: PaymentChange, now = new Date()) {
  const { businessId, bookingId, reason, action } = change;
  const booking = store.bookings.find(b => b.businessId === businessId && b.id === bookingId);
  if (!booking || store.businesses.length !== 1 || store.businesses[0].id !== businessId) {
    throw new PaymentError("התור לא נמצא בעסק");
  }
  const log = store.paymentLog ?? [];
  const history = log.filter(e => e.bookingId === bookingId && e.businessId === businessId);
  const last = history.at(-1);
  const active = isPaid(last);
  if (change.revision !== history.length || booking.updatedAt !== change.bookingUpdatedAt) {
    throw new PaymentError("פרטי התור השתנו. רעננו לפני שמירה נוספת");
  }
  const today = localMinute(now).slice(0, 10);
  const cancelled = booking.status === "cancelled";
  const stamp = now.toISOString();
  const snapshot = active ?? (action === "reverseRefund" ? last : undefined);
  const detail = {
    businessId, bookingId, reason, recordedAt: stamp, actor: "owner" as const,
    staffId: snapshot ? snapshot.staffId : booking.staffId, staffName: snapshot ? snapshot.staffName : booking.staffName,
    serviceName: snapshot?.serviceName ?? serviceName(store, booking),
  };
  if ((action === "void" || action === "reverseRefund" || (action === "paid" && last)) && !reason?.trim()) {
    throw new PaymentError("יש לציין סיבה לתיקון");
  }
  if (action === "void") {
    if (!active) throw new PaymentError("אין רישום תשלום פעיל");
    log.push({ ...detail, action });
  } else if (action === "reverseRefund") {
    if (last?.action !== "refund") throw new PaymentError("אין החזר פעיל");
    log.push({ ...detail, action, paidOn: last.paidOn, agorot: last.agorot });
  } else if (action === "cancel" || action === "refund") {
    if (cancelled !== (action === "refund")) throw new PaymentError("מצב התור השתנה");
    const disposition = action === "cancel" ? change.disposition : "refund";
    if (active) {
      const { paidOn, agorot } = active;
      if (disposition === "refund") {
        const date = change.refundedOn;
        if (!date || date < paidOn || date > today) throw new PaymentError("בחרו תאריך החזר בין התשלום להיום");
        log.push({ ...detail, action: "refund", paidOn, agorot, refundedOn: date });
      } else if (disposition === "keep" && !change.refundedOn) {
        log.push({ ...detail, action: "retained", paidOn, agorot });
      } else throw new PaymentError("בחרו מה קרה לתשלום");
    } else if (disposition || change.refundedOn) throw new PaymentError("אין תשלום פעיל בתור הזה");
    booking.status = "cancelled";
    booking.updatedAt = stamp;
  } else {
    if (cancelled && !(action === "paid" && active)) throw new PaymentError("התור בוטל");
    if (action !== "paid" && booking.date > today) throw new PaymentError("לא ניתן לסיים תור מיום עתידי");
    if (action === "completeOnly" && (active || booking.status === "completed")) {
      throw new PaymentError("בדקו את מצב התור והתשלום");
    }
    if (action === "paid" || (action === "completePaid" && !active)) {
      const quote = quoteAgorot(booking);
      const paidOn = action === "paid" ? change.paidOn : today;
      const agorot = change.agorot ?? quote;
      if (paidOn > today) throw new PaymentError("תאריך התשלום אינו יכול להיות בעתיד");
      if (agorot === null || (quote !== null ? agorot !== quote : agorot <= 0)) {
        throw new PaymentError("יש לרשום את מלוא המחיר שסוכם");
      }
      if (active && active.agorot === agorot && active.paidOn === paidOn) throw new PaymentError("התשלום כבר נרשם כך");
      log.push({ ...detail, action: "paid", paidOn, agorot });
    }
    if (action !== "paid") {
      if (active && booking.status === "completed") throw new PaymentError("התור כבר הושלם ושולם");
      booking.status = "completed";
      booking.updatedAt = stamp;
    }
  }
  store.paymentLog = log;
}

export const incomeLabels = {
  paid: "שולם", expected: "צפוי", unpaid: "לא שולם", cancelled: "בוטל",
  elsewhere: "שולם בתקופה אחרת", refunded: "הוחזר במלואו",
};

export type IncomeRow = {
  archived: boolean;
  workerId: string;
  refundedOn: string | null;
  id: string;
  date: string;
  time: string;
  updatedAt: string;
  status: Booking["status"];
  category: keyof typeof incomeLabels;
  service: string;
  customer: string;
  worker: string;
  quote: number | null;
  paidOn: string | null;
  amount: number | null;
  history: PaymentEntry[];
};

function totals() {
  const group = () => ({ count: 0, agorot: 0, unknown: 0 });
  return { paid: group(), refunds: group(), net: 0, unpaid: group(), expected: group(), cancelled: 0 };
}

export function incomeReport(store: BookeasyStore, businessId: string, period: string, staffId = "", now = new Date()) {
  const business = store.businesses.find(b => b.id === businessId);
  if (!business) return null;
  const current = localMinute(now);
  const year = period.slice(0, 4);
  const months = Array.from({length: 12}, (_, index) => ({
    period: year + "-" + String(index + 1).padStart(2, "0"), ...totals(),
  }));
  const total = totals();
  const histories = new Map<string, PaymentEntry[]>();
  for (const entry of store.paymentLog ?? []) {
    if (entry.businessId !== businessId) continue;
    const entries = histories.get(entry.bookingId) ?? [];
    entries.push(entry);
    histories.set(entry.bookingId, entries);
  }
  const workers = new Map(business.staff?.map(member => [member.id, member.name]));
  const rows: IncomeRow[] = [];
  function buckets(date: string) {
    if (!date.startsWith(year + "-")) return [];
    const month = months[Number(date.slice(5, 7)) - 1];
    if (!month) return [];
    return date.startsWith(period) ? [month, total] : [month];
  }
  for (const booking of store.bookings) {
    if (booking.businessId !== businessId) continue;
    const history = histories.get(booking.id) ?? [];
    const last = history.at(-1);
    // A refund closes one payment cycle. Restoring the appointment and paying
    // again must not overwrite that cycle's gross receipt or refund.
    const refunds = history.filter((e, index) => e.action === "refund" && history[index + 1]?.action !== "reverseRefund");
    const cycles: (PaymentEntry | null)[] = [...refunds];
    if (last?.action !== "refund" || booking.status !== "cancelled") cycles.push(isPaid(last));
    for (const [index, payment] of cycles.entries()) {
      if (payment?.action === "void") continue;
      const archived = index !== cycles.length - 1;
      const workerId = (payment ? payment.staffId : booking.staffId) ?? "~";
      const worker = (payment ? payment.staffName : booking.staffName) ?? workers.get(workerId) ?? "ללא שיוך";
      if (!workers.has(workerId)) workers.set(workerId, worker);
      if (staffId && workerId !== staffId) continue;
      const quote = quoteAgorot(booking);
      const cancelled = booking.status === "cancelled";
      const future = booking.status !== "completed" && booking.date + " " + booking.startTime > current;
      const refundedOn = payment?.action === "refund" ? payment.refundedOn : null;
      const paidOn = payment?.paidOn ?? null;
      const amount = payment?.agorot ?? quote;
      if (cancelled && !archived) for (const bucket of buckets(booking.date)) bucket.cancelled++;
      if (payment) {
        for (const bucket of buckets(payment.paidOn)) {
          bucket.paid.count++;
          bucket.paid.agorot += payment.agorot;
          bucket.net += payment.agorot;
        }
        if (refundedOn) for (const bucket of buckets(refundedOn)) {
          bucket.refunds.count++;
          bucket.refunds.agorot += payment.agorot;
          bucket.net -= payment.agorot;
        }
      } else if (!cancelled) {
        for (const bucket of buckets(booking.date)) {
          const group = future ? bucket.expected : bucket.unpaid;
          group.count++;
          if (amount === null) group.unknown++;
          else group.agorot += amount;
        }
      }
      const received = paidOn?.startsWith(period);
      if (!received && !refundedOn?.startsWith(period) && (archived || !booking.date.startsWith(period))) continue;
      const category = refundedOn ? "refunded" : received ? "paid" : paidOn ? "elsewhere"
        : cancelled ? "cancelled" : future ? "expected" : "unpaid";
      rows.push({
        id: booking.id, archived, date: booking.date, time: booking.startTime, updatedAt: booking.updatedAt,
        status: booking.status, category, workerId, worker, customer: booking.customerName,
        service: payment?.serviceName ?? serviceName(store, booking), amount, quote, paidOn, refundedOn, history,
      });
    }
  }
  if (staffId && !workers.has(staffId)) return null;
  rows.sort((a, b) => (b.paidOn ?? b.date).localeCompare(a.paidOn ?? a.date) || b.time.localeCompare(a.time));
  return {
    period, today: current.slice(0, 10), total, months, rows,
    workers: [...workers].map(([id, name]) => ({ id, name })),
  };
}

export type IncomeReport = NonNullable<ReturnType<typeof incomeReport>>;

function csvCell(value: string) {
  // Excel can interpret a formula even after whitespace, a BOM or a bidi control.
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, " ");
  const prefix = /^[\s\p{Cf}]*[=+@\-＝＋＠－]/u.test(clean) ? "'" : "";
  return '"' + prefix + clean.replaceAll('"', '""') + '"';
}

export function incomeCsv(report: IncomeReport, monthly: boolean) {
  const money = (value: number | null) => value === null ? "" : (value / 100).toFixed(2);
  const lines = monthly ? [
    ["חודש", "שולם בש״ח", "תורים ששולמו", "צפוי בש״ח", "תורים צפויים", "ללא מחיר צפוי",
      "לא שולם בש״ח", "תורים שלא שולמו", "ללא מחיר עבר", "ביטולים", "החזרים", "נטו בש״ח"],
    ...report.months.map(m => [m.period, money(m.paid.agorot), m.paid.count, money(m.expected.agorot),
      m.expected.count, m.expected.unknown, money(m.unpaid.agorot), m.unpaid.count, m.unpaid.unknown, m.cancelled, money(m.refunds.agorot), m.net / 100]),
  ] : [
    ["מזהה תור", "תאריך התור", "שעה", "שירות", "עובד", "מצב התור", "סיווג", "מחיר בהזמנה", "תאריך תשלום",
      "שולם בתקופה", "צפוי בתקופה", "לא שולם בתקופה", "תאריך החזר", "הוחזר בתקופה", "נטו בתקופה"],
    ...report.rows.map(r => [r.id, r.date, r.time, r.service, r.worker,
      ({ confirmed: "אושר", pending: "ממתין", cancelled: "בוטל", completed: "הושלם" })[r.status],
      incomeLabels[r.category], money(r.quote), r.paidOn ?? "",
      r.paidOn?.startsWith(report.period) ? money(r.amount) : "",
      ...["expected","unpaid"].map(key => r.category === key ? money(r.amount) : ""),
      r.refundedOn ?? "", r.refundedOn?.startsWith(report.period) ? money(r.amount) : "",
      ((r.paidOn?.startsWith(report.period) ? r.amount ?? 0 : 0) -
        (r.refundedOn?.startsWith(report.period) ? r.amount ?? 0 : 0)) / 100]),
  ];
  // Keep negative net amounts numeric. Only calculated amounts and counts are numbers.
  const encode = (cell: string | number) => typeof cell === "number" ? String(cell) : csvCell(cell);
  return "\uFEFF" + lines.map(line => line.map(encode).join(",")).join("\r\n") + "\r\n";
}
