"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value, label = "העתק לינק" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const fallback = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (manualLink) fallback.current?.select();
  }, [manualLink]);

  async function copy() {
    const fullValue = value.startsWith("/") ? `${window.location.origin}${value}` : value;
    try {
      await navigator.clipboard.writeText(fullValue);
      setManualLink("");
      setCopied(true);
    } catch {
      setCopied(false);
      setManualLink(fullValue);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-line bg-white px-4 py-2 text-sm font-bold text-foreground transition hover:border-primary"
      >
        {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        {copied ? "הלינק הועתק" : label}
      </button>
      <span role="status" className="sr-only">{copied ? "הלינק הועתק" : ""}</span>
      {manualLink && (
        <label className="grid min-w-0 gap-1 text-sm font-semibold">
          ההעתקה נכשלה. אפשר להעתיק את הקישור ידנית.
          <input ref={fallback} readOnly dir="ltr" value={manualLink} onFocus={event => event.target.select()}
            className="focus-ring min-h-11 w-full min-w-0 rounded-lg border border-line bg-white px-3" />
        </label>
      )}
    </>
  );
}
