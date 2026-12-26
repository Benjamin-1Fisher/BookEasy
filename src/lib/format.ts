import type { BookingStatus, DemoRequestStatus } from "@/lib/types";

export const dayNames = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export const bookingStatusLabels: Record<BookingStatus, string> = {
  pending: "ממתין לאישור",
  confirmed: "אושר",
  cancelled: "בוטל",
  completed: "הושלם",
};

export const demoStatusLabels: Record<DemoRequestStatus, string> = {
  new: "חדש",
  contacted: "נוצר קשר",
  closed: "נסגר",
};

export function formatPrice(price: number) {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatDuration(minutes: number) {
  if (minutes < 60) {
    return `${minutes} דקות`;
  }

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (!rest) {
    return hours === 1 ? "שעה" : `${hours} שעות`;
  }

  return `${hours} שעות ו-${rest} דקות`;
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${date}T12:00:00`));
}

export function todayKey() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
}

export function getBusinessToneClasses(tone: "teal" | "rose" | "blue") {
  const tones = {
    teal: "from-[#0d3032] via-[#09534c] to-[#125047]",
    rose: "from-[#321d28] via-[#713c51] to-[#743f39]",
    blue: "from-[#102f34] via-[#214c5e] to-[#315464]",
  };

  return tones[tone];
}
