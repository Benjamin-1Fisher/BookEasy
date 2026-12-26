"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Keyboard, Link2, MoveVertical, PauseCircle, RotateCcw, Type, Volume2, X, ZoomIn } from "lucide-react";
import { applyPreferences, colors, defaults, readPreferences, savePreferences, scales, type Preferences } from "./preferences";
import { positionLauncher } from "./launcher";
import { Reader } from "./Reader";

const toggles = [
  ["keyboard", "ניווט מקלדת מודגש", Keyboard],
  ["links", "הדגשת קישורים", Link2],
  ["font", "גופן קריא", Type],
  ["spacing", "ריווח טקסט", MoveVertical],
  ["motion", "הפחתת תנועה", PauseCircle],
] as const;

function Person() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="4" r="2.05" fill="currentColor" stroke="none" />
      <path d="m3.5 7 8.5 1.5L20.5 7M12 9v5m-5 7 5-7 5 7" fill="none" strokeWidth="2.35" />
    </svg>
  );
}

function Scale({ kind, value, change }: {
  kind: keyof typeof scales; value: number; change: (value: number) => void;
}) {
  const label = kind === "text" ? "טקסט" : "תצוגה";
  const steps = scales[kind];
  const i = steps.indexOf(value);
  return (
    <div className="be-step" role="group" aria-label={label}>
      {kind === "text" ? <Type aria-hidden size={21} /> : <ZoomIn aria-hidden size={21} />}
      <span>{label}</span>
      <div dir="ltr">
        <button aria-label={"הקטנת " + label} aria-disabled={i === 0} onClick={() => i > 0 && change(steps[i-1])}>−</button>
        <output aria-atomic="true">{value}%</output>
        <button aria-label={"הגדלת " + label} aria-disabled={i === steps.length-1}
          onClick={() => i < steps.length-1 && change(steps[i+1])}>+</button>
      </div>
    </div>
  );
}

export function AccessibilityMenu() {
  const [settings, setSettings] = useState(defaults);
  const [systemMotion, setSystemMotion] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const selected = useRef("");
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const readerButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemMotion(preference.matches);
    const initial = readPreferences();
    applyPreferences(initial);
    const frame = requestAnimationFrame(() => {
      setSettings(initial);
      update();
    });
    preference.addEventListener("change", update);
    const stop = positionLauncher(trigger.current!);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", update);
      stop?.();
    };
  }, []);

  function apply(next: Preferences) {
    applyPreferences(next);
    setSettings(next);
    setTemporary(!savePreferences(next));
  }

  function skip() {
    const target = document.querySelector<HTMLElement>("#booking, #dashboard-panel, #home-content") ||
      document.querySelector<HTMLElement>("main");
    if (!target) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function read() {
    const page = document.querySelector("main");
    const privatePage = window.location.pathname.startsWith("/dashboard") || page?.querySelector("#dashboard-panel");
    setText(selected.current || (privatePage ? "" : page?.innerText.trim() ?? ""));
  }

  function back() {
    setText(null);
    requestAnimationFrame(() => readerButton.current?.focus());
  }

  return (
    <>
      <a id="be-skip" href="#be-content" onClick={event => {event.preventDefault(); skip();}}>דילוג לתוכן המרכזי</a>
      <button id="be-access-toggle" type="button" ref={trigger} title="הגדרות נגישות" aria-label="הגדרות נגישות"
        aria-haspopup="dialog" aria-controls="be-access-panel"
        onPointerDown={() => {selected.current = window.getSelection()?.toString().trim() || "";}}
        onClick={event => {
          if (!event.detail) selected.current = window.getSelection()?.toString().trim() || "";
          dialog.current?.showModal();
          dialog.current?.querySelector(".be-body")?.scrollTo(0, 0);
        }}>
        <Person />
      </button>
      <dialog id="be-access-panel" ref={dialog} aria-labelledby="be-access-title"
        onClose={() => {
          selected.current = "";
          setText(null);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={event => {
          if (event.target !== event.currentTarget) return;
          const box = event.currentTarget.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
            event.currentTarget.close();
          }
        }}>
        <div className="be-top">
          <span><Person /></span>
          <h2 id="be-access-title">{text === null ? "הגדרות נגישות" : "קריאה והקראה"}</h2>
          <button id="be-close" aria-label="סגירת הגדרות נגישות" onClick={() => dialog.current?.close()}><X aria-hidden /></button>
        </div>
        <div className="be-body">
          {text !== null ? <Reader text={text} back={back} /> : <>
            <Scale kind="text" value={settings.text} change={value => apply({...settings, text:value})} />
            <Scale kind="zoom" value={settings.zoom} change={value => apply({...settings, zoom:value})} />
            <fieldset>
              <legend>צבע וניגודיות</legend>
              <div className="be-palette">
                {(Object.keys(colors) as (keyof typeof colors)[]).map(color => (
                  <label key={color}>
                    <input name="be-color" type="radio" value={color} checked={settings.color === color}
                      onChange={() => apply({...settings, color})} />
                    <b dir="ltr" aria-hidden="true">Aa</b>{colors[color]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="be-switches">
              {toggles.map(([option, label, Icon]) => {
                const forced = option === "motion" && systemMotion;
                return (
                  <button key={option} aria-pressed={forced || settings[option]} aria-disabled={forced}
                    onClick={() => !forced && apply({...settings, [option]:!settings[option]})}>
                    <Icon size={21} aria-hidden /><span>{forced ? "הפחתת תנועה לפי המכשיר" : label}</span><i aria-hidden />
                  </button>
                );
              })}
              <button id="be-reader" ref={readerButton} onClick={read}>
                <Volume2 size={21} aria-hidden /><span>הקראת טקסט</span><ArrowLeft size={18} aria-hidden />
              </button>
            </div>
            <details><summary>איך מנווטים במקלדת?</summary>
              <p>הניווט פעיל תמיד. עברו קדימה עם <bdi>Tab</bdi> ואחורה עם <bdi>Shift + Tab</bdi>. בחרו עם <bdi>Enter</bdi> או רווח וסגרו חלון עם <bdi>Esc</bdi>.</p>
            </details>
            {temporary && <p role="status">הדפדפן חוסם שמירה. הבחירות זמינות בעמוד הפתוח בלבד.</p>}
          </>}
        </div>
        <div className="be-foot">
          <button id="be-reset" onClick={() => {if (text !== null) back(); apply(defaults);}}>
            <RotateCcw size={18} aria-hidden />איפוס הגדרות
          </button>
          <a href="/accessibility" target="_blank" rel="noopener noreferrer" aria-label="הצהרת נגישות, נפתחת בלשונית חדשה">הצהרת נגישות</a>
        </div>
      </dialog>
    </>
  );
}
