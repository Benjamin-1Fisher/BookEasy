// Measure once after scrolling or layout changes. Don't put the launcher over
// a focused control, booking time or the mobile booking shortcut.
export function positionLauncher(button: HTMLButtonElement) {
  const content = document.getElementById("be-content");
  if (!content) return;
  let timer: number;
  function place() {
    const rect = button.getBoundingClientRect();
    const height = document.documentElement.clientHeight;
    const limit = height - rect.height - 12;
    const preferred = Math.min(limit, Math.round(height * 0.64));
    const controls = [...document.querySelectorAll<HTMLElement>(
      "#be-content :is(a, button, summary, label, select, input, textarea, [tabindex='0'], :focus-visible)",
    )].map(el => el.getBoundingClientRect()).filter(box =>
      box.height && box.top < height && box.bottom > 0 && box.left <= rect.right + 4);
    const candidates = [preferred, 12, limit, ...controls.flatMap(box => [box.top - rect.height - 6, box.bottom + 6])];
    const clear = candidates.filter(y => y >= 10 && y <= limit &&
      !controls.some(box => y + rect.height + 4 > box.top && y - 4 < box.bottom));
    const closest = clear.sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred))[0];
    button.style.top = (closest ?? preferred) + "px";
  }
  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(place, 100);
  }
  const observer = new ResizeObserver(schedule);
  observer.observe(content);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  document.addEventListener("focusin", schedule);
  place();
  return () => {
    observer.disconnect();
    window.clearTimeout(timer);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    document.removeEventListener("focusin", schedule);
  };
}
