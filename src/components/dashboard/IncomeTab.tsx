"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, CircleDashed, Download, RefreshCw, X } from "lucide-react";
import { bookingStatusLabels, formatPrice, todayKey } from "@/lib/format";
import { incomeLabels, type IncomeReport } from "@/lib/income";
import styles from "./IncomeTab.module.css";

type Row = IncomeReport["rows"][number];
const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("he-IL", { month: "long", timeZone: "UTC" }).format(Date.UTC(2024, i, 1)));
const timestamp = new Intl.DateTimeFormat("he-IL", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem",
});
const showDate = (date: string) => date.split("-").reverse().join(".");
const money = (agorot: number) => formatPrice(agorot / 100);
const stats = [
  ["paid", "התקבל בפועל", CheckCircle2],
  ["expected", "צפוי מתורים עתידיים", CalendarClock],
  ["unpaid", "ללא תשלום רשום", CircleDashed],
] as const;
const endpoint = "/api/admin/income";

function useIncome(url: string) {
  const [result, setResult] = useState<{ url: string; report?: IncomeReport }>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let pending: AbortController | undefined;
    async function refresh() {
      pending?.abort();
      pending = new AbortController();
      const { signal } = pending;
      try {
        const response = await fetch(url, { cache: "no-store", signal });
        if (!response.ok) throw new Error();
        const report: IncomeReport = await response.json();
        if (!signal.aborted) setResult({ url, report });
      } catch {
        if (!signal.aborted) setResult({ url });
      }
    }
    const visible = () => { if (!document.hidden) void refresh(); };
    void refresh();
    const timer = window.setInterval(visible, 60000);
    window.addEventListener("focus", visible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", visible);
      pending?.abort();
    };
  }, [url, revision]);
  const match = result?.url === url;
  return { report: match ? result.report : undefined, workers: result?.report?.workers ?? [], failed: match && !result.report, reload: () => setRevision(v => v + 1) };
}

function PaymentDialog({ row, today, businessId, close }: {
  row: Row; today: string; businessId: string; close: (message?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [undo, setUndo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editable = row.status !== "cancelled" || row.paidOn;
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const reason = String(data.get("reason") ?? "").trim();
    if (row.history.length && !reason) return setError("יש לציין סיבה לתיקון");
    const payment = undo ? { action: "void" } : {
      action: "paid", paidOn: data.get("paidOn"),
      agorot: row.quote ?? Math.round(Number(data.get("amount")) * 100),
    };
    setSaving(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payment, businessId, bookingId: row.id, bookingUpdatedAt: row.updatedAt,
          revision: row.history.length, reason: reason || undefined }),
      });
      if (response.ok) {
        close(undo ? "סימון התשלום בוטל" : "התשלום נשמר בדוח לפי תאריך התשלום");
        return;
      }
      const body = await response.json();
      setError(body.error || "השמירה נכשלה");
    } catch {
      setError("לא התקבל אישור שמירה. סגרו ורעננו את הדוח לפני ניסיון נוסף");
    }
    setSaving(false);
  }

  return (
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="payment-title"
      onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
      <div className={styles.line}>
        <h3 id="payment-title">{row.paidOn ? "פרטי התשלום" : "רישום תשלום"}</h3>
        <button type="button" onClick={() => close()} aria-label="סגירה" disabled={saving}><X size={18} /></button>
      </div>
      <p><bdi>{row.customer}</bdi> · {row.service} · {row.worker}</p>
      <p>מועד התור <bdi>{showDate(row.date)}</bdi> בשעה <bdi>{row.time}</bdi> · {bookingStatusLabels[row.status]}</p>
      {editable && <form onSubmit={save}>
        <fieldset disabled={saving}>
          {row.paidOn && <label className={styles.undo}>
            <input type="checkbox" checked={undo} onChange={e => setUndo(e.target.checked)} /> ביטול סימון שגוי
          </label>}
          {undo ? <p>הסימון יוסר מהדוח והפעולה תישמר בהיסטוריה. אין כאן החזר כספי.</p> : <>
            {row.quote === null ? <label>המחיר המלא שסוכם בש״ח
              <input name="amount" required type="number" min="0.01" max="10000" step="0.01" inputMode="decimal"
                defaultValue={row.paidOn && row.amount !== null ? row.amount / 100 : ""} />
              <small>המחיר לא נשמר בתור הישן. יש לבדוק אותו לפני הרישום.</small>
            </label> : <strong>המחיר בעת ההזמנה · <bdi>{money(row.quote)}</bdi></strong>}
            <label>תאריך התשלום בפועל
              <input name="paidOn" type="date" required min="1000-01-01" max={today} defaultValue={row.paidOn ?? today} />
            </label>
            <small>רשמו רק תשלום מלא שהתקבל. אין כאן סליקה, רישום החזר או הפקת קבלה.</small>
          </>}
          {row.history.length > 0 && <label>סיבת התיקון
            <input name="reason" required maxLength={200} placeholder="למשל תאריך שגוי" />
          </label>}
          <button className={styles.primary} type="submit">{saving ? "שומר…" : undo ? "ביטול הסימון" : row.paidOn ? "שמירת תיקון" : "סימון כשולם"}</button>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>}
      {row.history.length > 0 && <>
        <h4>היסטוריית רישום</h4>
        <ol>{row.history.slice().reverse().map((entry, i) => <li key={i}>
          <small>מנהל · <bdi>{timestamp.format(new Date(entry.recordedAt))}</bdi></small>
          {entry.action === "paid" ? <p><bdi>{money(entry.agorot)}</bdi> · שולם ב־<bdi>{showDate(entry.paidOn)}</bdi></p>
            : <p>סימון התשלום בוטל</p>}
          {entry.reason && <p>{entry.reason}</p>}
        </li>)}</ol>
      </>}
    </dialog>
  );
}

function Annual({ report, choose, url }: { report: IncomeReport; choose: (value: string) => void; url: string }) {
  const peak = Math.max(1, ...report.months.map(m => m.paid.agorot));
  return <section className={styles.box}>
    <div className={styles.line}>
      <h3>הכנסות לפי חודש</h3>
      <a href={url + "&format=months"} download><Download size={16} aria-hidden /> סיכום חודשי CSV</a>
    </div>
    <div className={styles.chart}>
      {report.months.map((m, i) => <button type="button" key={m.period} onClick={() => choose(m.period)}>
        <span>{months[i]}</span>
        <span className={styles.track}><span style={{ width: m.paid.agorot / peak * 100 + "%" }} /></span>
        <bdi>{money(m.paid.agorot)}</bdi><ChevronLeft size={16} aria-hidden />
      </button>)}
    </div>
  </section>;
}

function History({ report, open }: {report: IncomeReport; open: (row: Row) => void}) {
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState("");
  const rows = report.rows.filter(row => !category || (category === "cancelled" ?
    row.status === "cancelled" && row.date.startsWith(report.period) : row.category === category));
  const pages = Math.ceil(rows.length / 10);
  const index = Math.min(page, Math.max(0, pages - 1));
  return <section className={styles.box}>
    <div className={styles.line}>
      <h3>היסטוריית תורים</h3>
      <select aria-label="סינון לפי מצב תשלום" value={category} onChange={e => { setCategory(e.target.value); setPage(0); }}>
        <option value="">כל התורים</option>
        {Object.entries(incomeLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
      </select>
    </div>
    {!rows.length && <p className={styles.empty}>אין תורים להצגה בבחירה הזו</p>}
    <ul>{rows.slice(index * 10, index * 10 + 10).map(row => <li className={styles.row} key={row.id}>
      <div><strong><bdi>{row.customer}</bdi></strong><small><bdi>{showDate(row.date)}</bdi> · <bdi>{row.time}</bdi></small></div>
      <div>{row.service}<small>{row.worker}</small></div>
      <div><strong>{row.amount === null ? "מחיר חסר" : <bdi>{money(row.amount)}</bdi>}</strong>
        <small>{incomeLabels[row.category]} {row.paidOn && <bdi>{showDate(row.paidOn)}</bdi>}</small>
        {row.status === "cancelled" && row.paidOn && <small>התור בוטל</small>}
      </div>
      {(row.status !== "cancelled" || row.history.length > 0) && <button type="button" onClick={() => open(row)}>
        {row.paidOn || row.status === "cancelled" ? "פרטי תשלום" : "רישום תשלום"}
        <span className="sr-only"> עבור {row.customer} בתאריך {showDate(row.date)} בשעה {row.time}</span>
      </button>}
    </li>)}</ul>
    {pages > 1 && <div className={styles.line}>
      <button type="button" disabled={!index} onClick={() => setPage(index - 1)}>הקודם</button>
      <span aria-live="polite">עמוד {index + 1} מתוך {pages}</span>
      <button type="button" disabled={index + 1 >= pages} onClick={() => setPage(index + 1)}>הבא</button>
    </div>}
  </section>;
}

export function IncomeTab({ businessId }: { businessId: string }) {
  const [selection, setSelection] = useState("");
  const [staff, setStaff] = useState("");
  const [editing, setEditing] = useState<Row>();
  const [notice, setNotice] = useState("");
  const query = new URLSearchParams({ businessId });
  if (selection) query.set("period", selection);
  if (staff) query.set("staffId", staff);
  const url = endpoint + "?" + query;
  const { report, workers, failed, reload } = useIncome(url);
  const today = report?.today ?? todayKey();
  const period = selection || report?.period || today.slice(0, 7);
  const year = Number(period.slice(0, 4));
  const month = Number(period.slice(5));
  const annual = !month;
  const label = annual ? String(year) : months[month - 1] + " " + year;
  const choose = (value: string) => { setNotice(""); setSelection(value); };
  function move(step: number) {
    if (annual) return choose(String(year + step));
    choose(new Date(Date.UTC(year, month - 1 + step, 1)).toISOString().slice(0, 7));
  }
  return <section className={styles.income} aria-label="דוח הכנסות">
    <div className={styles.line}>
      <h2>הכנסות</h2>
      <div className={styles.actions}>
        <button type="button" aria-label="רענון הדוח" onClick={reload}><RefreshCw size={16} /></button>
        {report && <a download href={url + "&format=csv"} className={styles.primary}><Download size={16} aria-hidden /> ייצוא CSV</a>}
      </div>
    </div>
    <div className={styles.tools}>
      <div className={styles.switch}>
        <button type="button" aria-pressed={!annual} onClick={() => annual && choose(String(year) + "-" + today.slice(5, 7))}>חודש</button>
        <button type="button" aria-pressed={annual} onClick={() => choose(String(year))}>שנה</button>
      </div>
      <div className={styles.period}>
        <button type="button" aria-label={annual ? "שנה קודמת" : "חודש קודם"} disabled={period === "1000" || period === "1000-01"} onClick={() => move(-1)}><ChevronRight size={19}/></button>
        <strong aria-live="polite">{label}</strong>
        <button type="button" aria-label={annual ? "שנה הבאה" : "חודש הבא"} disabled={period === "9999" || period === "9999-12"} onClick={() => move(1)}><ChevronLeft size={19}/></button>
      </div>
      <button type="button" onClick={() => choose("")}>החודש הנוכחי</button>
      {(workers.some(w => w.id !== "~") || staff) && <select value={staff} aria-label="סינון הכנסות לפי עובד"
        onChange={e => { setStaff(e.target.value); setNotice(""); }}>
        <option value="">כל הצוות</option>
        {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {!report ? failed ? <p role="alert">לא ניתן לטעון את הדוח. בדקו את החיבור ורעננו.</p> : <p role="status">טוען דוח…</p> : <>
      <div className={styles.cards}>
        {stats.map(([key, title, Icon]) => {
          const metric = report.total[key];
          return <div key={key}>
            <h3><Icon size={17} aria-hidden />{title}</h3>
            <strong>{metric.unknown && metric.unknown === metric.count ? "—" : <bdi>{money(metric.agorot)}</bdi>}</strong>
            <span>{metric.count === 1 ? "תור אחד" : metric.count + " תורים"}
              {metric.unknown > 0 && " · " + metric.unknown + " ללא מחיר"}</span>
          </div>;
        })}
      </div>
      <div className={styles.note}>
        <strong>ביטולים בתקופה · {report.total.cancelled}</strong>
        <p>הכנסות לפי יום התשלום בישראל. הצפי ותורים ללא תשלום לפי מועד התור. ביטול תור אינו מבטל תשלום שנרשם.</p>
        {(report.total.expected.unknown + report.total.unpaid.unknown) > 0 && <p>תורים ללא מחיר נספרים אך אינם נכללים בסכומים.</p>}
      </div>
      {annual && <Annual report={report} choose={choose} url={url} />}
      <History key={url} report={report} open={row => { setNotice(""); setEditing(row); }} />
    </>}
    {editing && <PaymentDialog row={editing} today={today} businessId={businessId} close={message => {
      setEditing(undefined);
      if (message) setNotice(message);
      reload();
    }} />}
  </section>;
}
