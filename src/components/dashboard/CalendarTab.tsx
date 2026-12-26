"use client";

import { ArrowLeft, ArrowRight, CalendarDays, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { BusinessIcon } from "@/components/ui/BusinessIcon";
import type { CalendarDay } from "@/lib/calendar";
import { bookingStatusLabels, todayKey } from "@/lib/format";
import type { Business } from "@/lib/types";
import styles from "./CalendarTab.module.css";

const filters = { all: "כל היום", booked: "תורים", free: "שעות פנויות" } as const;
type Filter = keyof typeof filters;
type Row = CalendarDay["rows"][number];
const dayLabel = new Intl.DateTimeFormat("he-IL", {
  weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Jerusalem",
});
const money = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS", minimumFractionDigits: 0 });

// Move by civil dates. Neither the browser's time zone nor the DST offset changes the selected day.
function shift(date: string, step: number) {
  const next = new Date(date + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + step);
  return next.toISOString().slice(0, 10);
}

function useCalendar(businessId: string, date: string) {
  const [day, setDay] = useState<CalendarDay>();
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const query = new URLSearchParams({ businessId });
    if (date) query.set("date", date);
    let request: AbortController | undefined;
    async function load() {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      try {
        const response = await fetch("/api/admin/calendar?" + query, { cache: "no-store", signal });
        if (!response.ok) throw new Error(String(response.status));
        const data: CalendarDay = await response.json();
        if (!signal.aborted) {
          setDay(data);
          setError("");
        }
      } catch (e) {
        if (signal.aborted) return;
        setDay(undefined);
        setError(e instanceof Error && e.message === "401" ? "נדרשת כניסה מחדש ללוח הניהול." : "טעינת היומן נכשלה. נסו לרענן.");
      }
    }
    function whenVisible() {
      if (!document.hidden) void load();
    }
    void load();
    const timer = window.setInterval(whenVisible, 30000);
    window.addEventListener("focus", whenVisible);
    document.addEventListener("visibilitychange", whenVisible);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", whenVisible);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, [businessId, date, revision]);
  return { day: day?.date === (date || day?.today) ? day : undefined, error, reload: () => refresh(n => n + 1) };
}

function CalendarRow({ row, showStaff }: { row: Row; showStaff: boolean }) {
  const time = <th scope="row"><time dir="ltr">{row.startTime}</time></th>;
  if (row.kind === "closed") {
    return <tr className={styles.free}>{time}<td colSpan={4}>סגור עד <bdi>{row.endTime}</bdi></td></tr>;
  }
  if (row.kind === "free") {
    return <tr className={styles.free}>{time}<td colSpan={4}>
      <details>
        <summary>שעה פנויה{showStaff && row.staffName && <> · <bdi>{row.staffName}</bdi></>}<span className="sr-only"> בשעה {row.startTime}</span></summary>
        {row.services.map(service => (
          <small key={service.id}>{service.name} · {service.minutes} דק׳ · {money.format(service.price)}</small>
        ))}
      </details>
    </td></tr>;
  }
  return (
    <tr className={styles.booked}>
      {time}
      <td>
        <details>
          <summary><bdi>{row.customer}</bdi><span className="sr-only"> בשעה {row.startTime}, {row.service}</span></summary>
          <small>{bookingStatusLabels[row.status]} · עד <bdi>{row.endTime}</bdi></small>
          <small><bdi dir="ltr">{row.phone}</bdi></small>
          {row.notes && <small>{row.notes}</small>}
        </details>
        {showStaff && row.staffName && <small>{row.staffName}</small>}
        <small className={styles.compact}>{row.service} · {row.minutes} דק׳</small>
      </td>
      <td className={styles.wide}>{row.service}</td>
      <td className={styles.wide}>{row.minutes} דקות</td>
      <td>{row.price === undefined ? "—" : money.format(row.price)}</td>
    </tr>
  );
}

export function CalendarTab({ business }: { business: Business }) {
  const [date, setDate] = useState("");
  const [staff, setStaff] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const { day, error, reload } = useCalendar(business.id, date);
  const selected = date || day?.date || todayKey();
  const worker = day?.workers.find(w => w.id === staff);
  const rows = day?.rows.filter(r => !worker || r.kind === "closed" || r.staffId === worker.id) ?? [];
  const appointments = rows.filter(r => r.kind === "booked");
  const free = rows.filter(r => r.kind === "free").length;
  const total = appointments.some(r => r.price === undefined) ? "—" :
    money.format(appointments.reduce((sum, r) => sum + (r.price ?? 0), 0));
  const visible = rows.filter(r => filter === "all" || r.kind === filter);
  let note = "";
  if (day && (worker?.closed ?? day.closed)) note = "אין פעילות ביום זה.";
  else if (day && selected < day.today) note = "בתאריך שעבר מוצגים תורים בלבד.";
  else if (day && selected > shift(day.today, 90)) note = "ניתן להזמין תורים עד 90 יום מראש.";

  return (
    <section aria-labelledby="diary-heading" className={styles.diary}>
      <header>
        <span className={styles.icon}><BusinessIcon value={business.businessIcon} /></span>
        <div><small>{business.name}</small><h2 id="diary-heading">לוח המנהל</h2></div>
        <button type="button" onClick={() => { setDate(""); reload(); }}>היום</button>
        <button type="button" aria-label="רענון היומן" onClick={reload}><RefreshCw size={17} aria-hidden="true" /></button>
      </header>
      <div className={styles.content}>
        <div className={styles.controls}>
          <div className={styles.date}>
            <button type="button" aria-label="יום קודם" disabled={selected === "0001-01-01"} onClick={() => setDate(shift(selected, -1))}>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <label>
              <b id="calendar-date-label" aria-live="polite">{dayLabel.format(new Date(selected + "T12:00:00Z"))}</b>
              <CalendarDays size={18} aria-hidden="true" />
              <input type="date" aria-label="תאריך היומן" aria-describedby="calendar-date-label" min="0001-01-01" max="9999-12-31" value={selected}
                onClick={event => event.currentTarget.showPicker?.()}
                onKeyDown={event => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.currentTarget.showPicker?.();
                  }
                }}
                onChange={event => { if (event.target.value && event.target.validity.valid) setDate(event.target.value); }} />
            </label>
            <button type="button" aria-label="יום הבא" disabled={selected === "9999-12-31"} onClick={() => setDate(shift(selected, 1))}>
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
          </div>
          {!!day?.workers.length && (
            <select aria-label="סינון לפי עובד" value={worker?.id ?? ""} onChange={event => setStaff(event.target.value)}>
              <option value="">כל העובדים</option>
              {day.workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          )}
        </div>
        <div role="status" aria-atomic="true" className={day || error ? "sr-only" : undefined}>
          {error ? "" : day ? (
            <>
              {worker?.name ?? "כל העובדים"}. {filters[filter]}.
              {filter !== "free" && ` מספר התורים ${appointments.length}.`}
              {filter !== "booked" && ` מספר השעות הפנויות ${free}.`} {note}
            </>
          ) : "טוענים את היומן…"}
        </div>
        {error ? <p role="alert">{error}</p> : day && <>
          <output aria-label="סיכום היום" aria-live="off">
            <span>תורים<b>{appointments.length}</b></span>
            <span>שעות פנויות<b>{free}</b></span>
            <span>שווי התורים<b>{total}</b></span>
          </output>
          <div className={styles.filters} role="group" aria-label="סינון היומן">
            {(Object.keys(filters) as Filter[]).map(key => (
              <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{filters[key]}</button>
            ))}
          </div>
          {note && <p>{note}</p>}
          <div className={styles.tableArea} tabIndex={0} role="region" aria-label="שעות ופרטי תורים, ניתן לגלול לצדדים">
            <table aria-label="יומן התורים" aria-describedby="calendar-help">
              <thead><tr>
                <th scope="col">שעה</th><th scope="col">לקוח</th>
                <th className={styles.wide} scope="col">שירות</th><th className={styles.wide} scope="col">משך</th>
                <th scope="col">מחיר</th>
              </tr></thead>
              <tbody>
                {visible.map(row => <CalendarRow key={row.kind === "free" ? "free:" + row.staffId + ":" + row.startTime : row.id} row={row} showStaff={!worker} />)}
                {!visible.length && <tr><td colSpan={5}>{filter === "booked" ? "אין תורים ביום זה" : filter === "free" ? "אין שעות פנויות ביום זה" : "אין תורים או שעות פנויות להצגה"}</td></tr>}
              </tbody>
            </table>
          </div>
          <small id="calendar-help">השעות לפי שעון ישראל. כל שעת התחלה פנויה נספרת פעם אחת לכל עובד. לחצו על שם הלקוח או על שעה פנויה לפרטים.</small>
        </>}
      </div>
    </section>
  );
}
