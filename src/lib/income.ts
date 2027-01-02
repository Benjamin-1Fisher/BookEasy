import type { Booking, BookeasyStore, PaymentEntry } from "./types";

export type PaymentChange = {
  businessId: "client";
  bookingId: string;
  revision: number;
  bookingUpdatedAt: string;
  reason?: string;
} & ({ action: "paid"; paidOn: string; agorot: number } | { action: "void" });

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

// Called under the installation's existing BEGIN IMMEDIATE write lock.
export function recordPayment(store: BookeasyStore, change: PaymentChange, now = new Date()) {
  const { businessId, bookingId, reason } = change;
  const booking = store.bookings.find(b => b.businessId === businessId && b.id === bookingId);
  if (!booking || store.businesses.length !== 1 || store.businesses[0].id !== businessId) {
    throw new PaymentError("התור לא נמצא בעסק");
  }
  const log = store.paymentLog ?? [];
  const history = log.filter(e => e.bookingId === bookingId && e.businessId === businessId);
  const last = history.at(-1);
  if (change.revision !== history.length || booking.updatedAt !== change.bookingUpdatedAt) {
    throw new PaymentError("פרטי התור השתנו. רעננו את הדוח לפני שמירה נוספת");
  }
  if (last && !reason?.trim()) throw new PaymentError("יש לציין סיבה לתיקון");
  const detail = {
    businessId, bookingId, reason, recordedAt: now.toISOString(), actor: "owner" as const,
    staffId: last ? last.staffId : booking.staffId, staffName: last ? last.staffName : booking.staffName,
    serviceName: last?.serviceName ?? serviceName(store, booking),
  };
  if (change.action === "void") {
    if (last?.action !== "paid") throw new PaymentError("אין רישום תשלום פעיל");
    log.push({ ...detail, action: "void" });
  } else {
    if (booking.status === "cancelled" && last?.action !== "paid") throw new PaymentError("התור בוטל");
    const { paidOn, agorot } = change;
    if (paidOn > localMinute(now).slice(0, 10)) throw new PaymentError("תאריך התשלום אינו יכול להיות בעתיד");
    const quote = quoteAgorot(booking);
    if (quote !== null ? agorot !== quote : agorot <= 0) throw new PaymentError("יש לרשום את מלוא המחיר שסוכם");
    if (last?.action === "paid" && last.agorot === agorot && last.paidOn === paidOn) {
      throw new PaymentError("התשלום כבר נרשם כך");
    }
    log.push({ ...detail, action: "paid", paidOn, agorot });
  }
  store.paymentLog = log;
}

export const incomeLabels = {
  paid: "שולם", expected: "צפוי", unpaid: "לא שולם", cancelled: "בוטל",
  elsewhere: "שולם בתקופה אחרת",
};

type Row = {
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
  return { paid: group(), unpaid: group(), expected: group(), cancelled: 0 };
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
  const rows: Row[] = [];
  for (const booking of store.bookings) {
    if (booking.businessId !== businessId) continue;
    const history = histories.get(booking.id) ?? [];
    const last = history.at(-1);
    const paid = last?.action === "paid" ? last : null;
    const workerId = (paid ? paid.staffId : booking.staffId) ?? "~";
    const worker = (paid ? paid.staffName : booking.staffName) ?? workers.get(workerId) ?? "ללא שיוך";
    if (!workers.has(workerId)) workers.set(workerId, worker);
    if (staffId && workerId !== staffId) continue;

    const quote = quoteAgorot(booking);
    const cancelled = booking.status === "cancelled";
    const future = booking.status !== "completed" && booking.date + " " + booking.startTime > current;
    const category = paid ? "paid" : cancelled ? "cancelled" : future ? "expected" : "unpaid";
    const date = paid?.paidOn ?? booking.date;
    const amount = paid?.agorot ?? quote;
    // Money follows its payment date. Cancellations follow the appointment and never reverse money.
    if (cancelled && booking.date.startsWith(year)) {
      months[Number(booking.date.slice(5, 7)) - 1].cancelled++;
      if (booking.date.startsWith(period)) total.cancelled++;
    }
    if (category !== "cancelled" && date.startsWith(year)) {
      const month = months[Number(date.slice(5, 7)) - 1];
      for (const bucket of date.startsWith(period) ? [month, total] : [month]) {
        bucket[category].count++;
        if (amount === null) bucket[category].unknown++;
        else bucket[category].agorot += amount;
      }
    }
    // Keep a prepaid appointment findable in its service month, without double counting it.
    if (!date.startsWith(period) && !booking.date.startsWith(period)) continue;
    rows.push({
      id: booking.id, date: booking.date, time: booking.startTime, updatedAt: booking.updatedAt,
      status: booking.status, category: date.startsWith(period) ? category : "elsewhere",
      worker, customer: booking.customerName, service: paid?.serviceName ?? serviceName(store, booking),
      amount, quote, paidOn: paid?.paidOn ?? null, history,
    });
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
      "לא שולם בש״ח", "תורים שלא שולמו", "ללא מחיר עבר", "ביטולים"],
    ...report.months.map(m => [m.period, money(m.paid.agorot), m.paid.count, money(m.expected.agorot),
      m.expected.count, m.expected.unknown, money(m.unpaid.agorot), m.unpaid.count, m.unpaid.unknown, m.cancelled]),
  ] : [
    ["מזהה תור", "תאריך התור", "שעה", "שירות", "עובד", "מצב התור", "סיווג", "מחיר בהזמנה", "תאריך תשלום",
      "שולם בתקופה", "צפוי בתקופה", "לא שולם בתקופה"],
    ...report.rows.map(r => [r.id, r.date, r.time, r.service, r.worker,
      ({ confirmed: "אושר", pending: "ממתין", cancelled: "בוטל", completed: "הושלם" })[r.status],
      incomeLabels[r.category], money(r.quote), r.paidOn ?? "",
      ...["paid","expected","unpaid"].map(key => r.category === key ? money(r.amount) : "")]),
  ];
  return "\uFEFF" + lines.map(line => line.map(cell => csvCell(String(cell))).join(",")).join("\r\n") + "\r\n";
}
