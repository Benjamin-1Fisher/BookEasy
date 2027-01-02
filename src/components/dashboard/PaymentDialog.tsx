"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { bookingStatusLabels, formatPrice } from "@/lib/format";
import type { IncomeRow } from "@/lib/income";
import styles from "./IncomeTab.module.css";

const timestamp = new Intl.DateTimeFormat("he-IL", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem",
});
const showDate = (date: string) => date.split("-").reverse().join(".");
const money = (agorot: number) => formatPrice(agorot / 100);
export type EditMode = "edit" | "cancel" | "complete" | "void";

export async function savePayment(row: IncomeRow, data: Record<string, unknown>) {
  const response = await fetch("/api/admin/income", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, businessId: "client", bookingId: row.id, bookingUpdatedAt: row.updatedAt,
      revision: row.history.length }),
  }).catch(() => null);
  if (!response) throw new Error("לא התקבל אישור שמירה. רעננו לפני ניסיון נוסף");
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "השמירה נכשלה. בדקו את ההתחברות");
  }
  // Tell other open owner tabs to re-read server state. No booking details leave the page.
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("bookeasy-income");
    channel.postMessage("refresh");
    channel.close();
  }
}

// Native date controls follow device settings, which may put the month first.
function PaymentDate({ name, initial, min, today }: {
  name: "paidOn" | "refundedOn"; initial: string; min: string; today: string;
}) {
  const [value, setValue] = useState(initial);
  const date = new Date(value + "T12:00:00Z");
  return <>
    <input name={name} type="date" dir="ltr" required min={min} max={today} defaultValue={initial}
      onChange={event => setValue(event.currentTarget.value)} aria-describedby={name + "-display"} />
    <small id={name + "-display"} aria-live="polite">
      {Number.isFinite(date.getTime()) && date.toLocaleDateString("he-IL", { dateStyle: "long", timeZone: "Asia/Jerusalem" })}
    </small>
  </>;
}

export function PaymentDialog({ row, today, mode = "edit", close }: {
  row: IncomeRow; today: string; mode?: EditMode; close: (message?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [undo, setUndo] = useState(mode === "void");
  const [choice, choose] = useState("");
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const cancel = mode === "cancel";
  const quick = mode === "complete";
  const refund = choice === "refund";
  const reverse = Boolean(row.refundedOn);
  const editing = !cancel && !quick && !refund && !reverse;
  const editable = !row.archived && (row.status !== "cancelled" || row.paidOn);
  const needReason = reverse || (editing && row.history.length > 0);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const data = new FormData(event.currentTarget);
    const reason = String(data.get("reason") ?? "").trim();
    if (needReason && !reason) return setError("יש לציין סיבה לתיקון");
    const agorot = row.quote ?? Math.round(Number(data.get("amount")) * 100);
    const refundedOn = refund ? data.get("refundedOn") : undefined;
    const change = cancel ? { action: "cancel", disposition: choice || undefined, refundedOn }
      : refund ? { action: "refund", refundedOn }
      : reverse ? { action: "reverseRefund", reason }
      : undo ? { action: "void", reason }
      : quick ? { action: "completePaid", agorot }
      : { action: "paid", paidOn: data.get("paidOn"), agorot, reason: reason || undefined };
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await savePayment(row, change);
      close(cancel ? (refund ? "התור בוטל וההחזר נרשם" : "התור בוטל")
        : refund ? "ההחזר נרשם" : reverse ? "רישום ההחזר בוטל" : undo ? "סימון התשלום בוטל"
        : quick ? "התור הושלם והתשלום נרשם" : "התשלום נשמר בדוח לפי תאריך התשלום");
    } catch (e) {
      setError(e instanceof Error ? e.message : "השמירה נכשלה");
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog className={[styles.income, styles.dialog].join(" ")} ref={dialog} aria-labelledby="payment-title"
      onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
      <div className={styles.line}>
        <h3 id="payment-title">{cancel ? "ביטול תור" : row.paidOn ? "פרטי התשלום" : "רישום תשלום"}</h3>
        <button type="button" onClick={() => close()} aria-label="סגירה" disabled={saving}><X size={18} /></button>
      </div>
      <p><bdi>{row.customer}</bdi> · {row.service} · {row.worker}</p>
      <p>מועד התור <bdi>{showDate(row.date)}</bdi> בשעה <bdi>{row.time}</bdi> · {bookingStatusLabels[row.status]}</p>
      {editable && <form onSubmit={save}>
        <fieldset disabled={saving}>
          {cancel && (row.paidOn ? <>
            <strong>כבר התקבלו <bdi>{money(row.amount!)}</bdi>. מה קרה לתשלום?</strong>
            <label className={styles.undo}><input type="radio" name="choice" required checked={choice === "keep"}
              onChange={() => choose("keep")} /> התשלום נשאר בעסק</label>
            <label className={styles.undo}><input type="radio" name="choice" required checked={refund}
              onChange={() => choose("refund")} /> הכסף הוחזר במלואו</label>
          </> : <p>התור יוסר מהיומן ומהצפי ויישמר בהיסטוריית ההזמנות.</p>)}
          {!cancel && row.status === "cancelled" && row.paidOn && !reverse && <label className={styles.undo}>
            <input type="checkbox" checked={refund} onChange={e => { setUndo(false); choose(e.target.checked ? "refund" : ""); }} />
            הכסף הוחזר במלואו
          </label>}
          {refund && <label>תאריך ההחזר בפועל
            <PaymentDate name="refundedOn" min={row.paidOn!} initial={today} today={today} />
            <small>רישום ידני בלבד, לאחר שהכסף הוחזר. המערכת לא מעבירה כסף.</small>
          </label>}
          {reverse && <p>החזר מלא נרשם ב־<bdi>{showDate(row.refundedOn!)}</bdi>. בטלו אותו רק אם נרשם בטעות.</p>}
          {editing && row.paidOn && <label className={styles.undo}>
            <input type="checkbox" checked={undo} onChange={e => setUndo(e.target.checked)} /> ביטול סימון שגוי
          </label>}
          {undo && <p>הסימון יוסר מהדוח והפעולה תישמר בהיסטוריה. אין כאן החזר כספי.</p>}
          {(quick || (editing && !undo)) && <>
            {row.quote === null ? <label>המחיר המלא שסוכם בש״ח
              <input name="amount" required type="number" min="0.01" max="10000" step="0.01" inputMode="decimal"
                defaultValue={row.paidOn && row.amount !== null ? row.amount / 100 : ""} />
              <small>המחיר לא נשמר בתור הישן. יש לבדוק אותו לפני הרישום.</small>
            </label> : <strong>המחיר בעת ההזמנה · <bdi>{money(row.quote)}</bdi></strong>}
            {!quick && <label>תאריך התשלום בפועל
              <PaymentDate name="paidOn" min="1000-01-01" initial={row.paidOn ?? today} today={today} />
            </label>}
            <small>רשמו רק תשלום מלא שהתקבל. אין כאן סליקה או הפקת קבלה.</small>
          </>}
          {needReason && <label>סיבת התיקון
            <input name="reason" required maxLength={200} placeholder="למשל תאריך שגוי" />
          </label>}
          <button className={styles.primary} type="submit">{saving ? "שומר…" : cancel ? "אישור ביטול התור"
            : refund ? "רישום החזר מלא" : reverse ? "ביטול רישום ההחזר" : undo ? "ביטול הסימון"
            : quick ? "בוצע ושולם" : row.paidOn ? "שמירת תיקון" : "סימון כשולם"}</button>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>}
      {row.history.length > 0 && <>
        <h4>היסטוריית רישום</h4>
        <ol>{row.history.slice().reverse().map((entry, i) => <li key={i}>
          <small>מנהל · <bdi>{timestamp.format(new Date(entry.recordedAt))}</bdi></small>
          {entry.action === "void" ? <p>סימון התשלום בוטל</p>
            : entry.action === "refund" ? <p>הוחזרו <bdi>{money(entry.agorot)}</bdi> ב־<bdi>{showDate(entry.refundedOn)}</bdi></p>
            : entry.action === "retained" ? <p>התור בוטל והתשלום נשאר בעסק</p>
            : entry.action === "reverseRefund" ? <p>רישום ההחזר בוטל</p>
            : <p><bdi>{money(entry.agorot)}</bdi> · שולם ב־<bdi>{showDate(entry.paidOn)}</bdi></p>}
          {entry.reason && <p>{entry.reason}</p>}
        </li>)}</ol>
      </>}
    </dialog>
  );
}
