export const colors = {
  original: "רגיל",
  dark: "כהה",
  light: "בהיר",
  strong: "מוגבר",
  gray: "מונוכרום",
};

export const scales = {
  text: [90, 100, 110, 125, 150, 175, 200],
  zoom: [90, 100, 110, 125, 150],
};

export const defaults = {
  text: 100, zoom: 100, color: "original" as keyof typeof colors,
  keyboard: false, links: false, font: false, spacing: false, motion: false,
};
export type Preferences = typeof defaults;
const key = "bookeasy.access.v1";

export function readPreferences(): Preferences {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    const next = { ...defaults };
    if (typeof stored?.color === "string" && Object.hasOwn(colors, stored.color)) next.color = stored.color;
    for (const option of ["keyboard", "links", "font", "spacing", "motion"] as const) {
      next[option] = stored?.[option] === true;
    }
    for (const prop of ["text", "zoom"] as const) {
      if (scales[prop].includes(stored?.[prop])) next[prop] = stored[prop];
    }
    return next;
  } catch {
    return defaults;
  }
}

export function savePreferences(next: Preferences) {
  try {
    if (next === defaults) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function applyPreferences(next: Preferences) {
  const root = document.documentElement;
  root.dataset.beColor = next.color;
  for (const prop of ["keyboard", "links", "font", "spacing", "motion"] as const) {
    root.toggleAttribute("data-be-" + prop, next[prop]);
  }
  root.toggleAttribute("data-be-sized", next.text > 100 || next.zoom > 100 || next.spacing);
  root.toggleAttribute("data-be-large", next.text * next.zoom >= 14500);
  root.style.setProperty("--be-type", String(next.text / 100));
  root.style.setProperty("--be-zoom", String(next.zoom / 100));
}
