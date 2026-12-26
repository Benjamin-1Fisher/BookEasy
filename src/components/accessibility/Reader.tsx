import { useEffect, useRef, useState } from "react";

// Read only text on screen, never field values. In the owner dashboard the
// caller supplies an explicit selection, not the customer list by default.
export function Reader({ text, back }: { text: string; back: () => void }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    backButton.current?.focus();
    const synth = window.speechSynthesis;
    if (!synth) return;
    const findVoice = () => setVoice(synth.getVoices().find(v => v.localService && /^(he|iw)(-|$)/i.test(v.lang)));
    findVoice();
    synth.addEventListener("voiceschanged", findVoice);
    function cancel() {
      if (!current.current) return;
      current.current = null;
      synth.cancel();
      setPlaying(false);
    }
    window.addEventListener("pagehide", cancel);
    return () => {
      cancel();
      window.removeEventListener("pagehide", cancel);
      synth.removeEventListener("voiceschanged", findVoice);
    };
  }, []);

  function toggle() {
    if (!voice) return;
    if (current.current) {
      current.current = null;
      speechSynthesis.cancel();
      setPlaying(false);
      return;
    }
    setFailed(false);
    setPlaying(true);
    const parts = text.match(/[^\n]{1,170}(?:\s|$)|[^\n]{1,170}/g) || [];
    function readNext() {
      const part = parts.shift();
      if (!part || !voice) {
        current.current = null;
        setPlaying(false);
        return;
      }
      const phrase = new SpeechSynthesisUtterance(part);
      current.current = phrase;
      phrase.lang = voice.lang;
      phrase.voice = voice;
      phrase.onend = () => { if (current.current === phrase) readNext(); };
      phrase.onerror = () => {
        if (current.current !== phrase) return;
        current.current = null;
        setFailed(true);
        setPlaying(false);
      };
      speechSynthesis.speak(phrase);
    }
    readNext();
  }

  return (
    <div id="be-reading">
      <button type="button" ref={backButton} id="be-back" onClick={back}>חזרה להגדרות</button>
      <p role="status">
        {!text ? "כדי לשמור על פרטיות הלקוחות, סמנו בלוח הניהול את הקטע שברצונכם לקרוא לפני פתיחת תפריט הנגישות." :
          failed ? "ההקראה לא הצליחה. בדקו את הגדרות הקול במכשיר." :
          !voice ? "אין קול עברי מקומי זמין. אפשר לקרוא כאן בהגדלה או להתקין קול עברי במכשיר." :
          "אפשר לסמן קטע בעמוד לפני פתיחת התפריט כדי להקריא רק אותו."}
      </p>
      {voice && text && <button type="button" id="be-speak" onClick={toggle}>{playing ? "עצירת הקראה" : "התחלת הקראה"}</button>}
      {text && <div id="be-copy" className="whitespace-pre-line" role="region" aria-label="קריאה מוגדלת" tabIndex={0}>{text}</div>}
    </div>
  );
}
