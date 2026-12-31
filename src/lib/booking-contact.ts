// Shared by the public booking form and POST /api/bookings.
// These checks validate the format only. They cannot verify ownership.
export function validBookingName(name: string) {
  const text = name.trim();
  return text.length <= 80 && (text.match(/\p{L}/gu)?.length ?? 0) >= 2 &&
    /^[\p{L}\p{M} .’'״׳"‐‑-]+$/u.test(text);
}

export function validBookingPhone(phone: string) {
  const text = phone.trim();
  if (text.length > 24 || !/^\+?(?:\(\d+\)|\d)(?:[ -]?(?:\(\d+\)|\d))*$/.test(text)) return false;
  const number = text.replace(/[ ()-]/g, "").replace(/^\+972/, "0");
  if (/^\+/.test(number)) return /^\+[1-9]\d{7,14}$/.test(number) && !/^\+(\d)\1+$/.test(number);
  return /^0(?:[23489]\d{7}|[57]\d{8})$/.test(number);
}

export const nameHint = "הזינו שם עם שתי אותיות לפחות, ללא מספרים.";
export const phoneHint = "הזינו מספר טלפון כולל קידומת, למשל 050-1234567.";
