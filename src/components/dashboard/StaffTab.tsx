import { useRef, useState, type FormEvent } from "react";
import { dayNames, formatPrice } from "@/lib/format";
import { monthlyPrice, launchPlan } from "@/lib/pricing";
import type { AvailabilityRule, Business, Service, StaffMember } from "@/lib/types";

type StaffProps = {
  business: Business;
  services: Service[];
  rules: AvailabilityRule[];
  refreshSummary: () => Promise<void>;
  notify: (message: string) => void;
};

const input = "focus-ring min-w-0 rounded-lg border border-line bg-white px-3 py-2";
type Offer = NonNullable<StaffMember["services"]>[number];

export function StaffTab({ business, services, rules, refreshSummary, notify }: StaffProps) {
  const addButton = useRef<HTMLButtonElement>(null);
  const lastNameField = useRef<HTMLInputElement>(null);
  const [team, setTeam] = useState(business.staff ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const activeCount = team.filter(member => member.isActive).length;
  const defaults = dayNames.map((_, dayOfWeek) => {
    const rule = rules.find(item => item.dayOfWeek === dayOfWeek);
    return { dayOfWeek, startTime: rule?.startTime ?? "09:00", endTime: rule?.endTime ?? "17:00", isActive: rule?.isActive ?? false };
  });

  function add() {
    setTeam([...team, { id: crypto.randomUUID(), name: "", isActive: true }]);
    requestAnimationFrame(() => lastNameField.current?.focus());
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId: business.id, revision: business.staffRevision ?? 0, staff: team }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "לא הצלחנו לשמור את הצוות");
        return;
      }
      await refreshSummary();
      notify("פרטי הצוות נשמרו");
    } catch {
      setError("החיבור נקטע. רעננו את הדף כדי לבדוק אם השינויים נשמרו.");
    } finally {
      setSaving(false);
      // Saving can remount the form when its server revision changes.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          document.querySelector<HTMLButtonElement>('#dashboard-panel form[aria-labelledby="staff-heading"] button[type="submit"]')?.focus();
        }
      });
    }
  }

  return (
    <form onSubmit={save} aria-labelledby="staff-heading" className="soft-card min-w-0 rounded-lg p-5">
      <h2 id="staff-heading" className="text-xl font-extrabold">צוות ויומנים</h2>
      <p className="mt-2 text-muted">לכל עובד יומן משלו. ברירת המחדל היא כל השירותים ושעות הפעילות של העסק.</p>
      <p role="status" className="my-3 font-bold text-primary">מחיר חודשי לפי הצוות הפעיל · {formatPrice(monthlyPrice(activeCount))}</p>
      <p className="text-sm">{launchPlan.staffLabel}</p>
      {!business.staff?.length && <p className="mt-3">בשמירה הראשונה התורים הקיימים ישויכו לעובד הפעיל הראשון ברשימה.</p>}
      <fieldset disabled={saving} className="mt-4 grid min-w-0 gap-4">
        <legend className="sr-only">פרטי העובדים וזמינותם</legend>
        {team.map((member, index) => {
          const label = member.name.trim() || `עובד ${index + 1}`;
          function update(patch: Partial<StaffMember>) {
            setTeam(team.map(item => item.id === member.id ? { ...item, ...patch } : item));
          }
          const offers = member.services ?? [];
          function setOffer(serviceId: string, offer?: Offer) {
            const others = offers.filter(item => item.serviceId !== serviceId);
            update({ services: offer ? [...others, offer] : others });
          }
          const hours = member.hours;
          return (
            <div key={member.id} role="group" aria-label={`פרטי ${label}`} className="grid min-w-0 gap-4 rounded-lg border border-line p-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="grid min-w-0 gap-1 font-bold">שם עובד {index + 1} (חובה)
                  <input ref={index === team.length - 1 ? lastNameField : null} className={input} required maxLength={80} value={member.name}
                    onChange={event => update({ name: event.target.value })} />
                </label>
                <label><input type="checkbox" className="focus-ring" checked={member.isActive}
                  onChange={event => update({ isActive: event.target.checked })} /> פעיל להזמנות</label>
                {!business.staff?.some(item => item.id === member.id) &&
                  <button type="button" className="focus-ring" aria-label={`הסרת טיוטה של ${label}`} onClick={() => {
                    setTeam(team.filter(item => item.id !== member.id));
                    addButton.current?.focus();
                  }}>הסרת טיוטה</button>}
              </div>
              <label className="font-bold">
                <input type="checkbox" className="focus-ring" checked={!!member.services} onChange={event => update({
                  services: event.target.checked ? services.map(service => ({ serviceId: service.id })) : undefined,
                })} /> התאמת שירותים, מחיר ומשך
              </label>
              {member.services && <div className="grid gap-3">
                <p className="text-sm text-muted">השאירו מחיר או משך ריקים כדי להשתמש בערכי השירות הרגילים.</p>
                {services.map(service => {
                  const offer = offers.find(item => item.serviceId === service.id);
                  return (
                    <div key={service.id} role="group" aria-label={`${service.name} אצל ${label}`} className="grid items-center gap-2 sm:grid-cols-3">
                      <label><input type="checkbox" className="focus-ring" checked={!!offer} onChange={event =>
                        setOffer(service.id, event.target.checked ? { serviceId: service.id } : undefined)} /> {service.name}
                        {!service.isActive && " (מושבת)"}</label>
                      {offer && <>
                        <label className="grid min-w-0 gap-1 text-sm">מחיר בש״ח
                          <input className={input} aria-label={`מחיר בש״ח עבור ${service.name} אצל ${label}`} type="number" min={0} max={10000} step="0.01" placeholder={String(service.price)}
                            value={offer.price ?? ""} onChange={event => setOffer(service.id, {
                              ...offer, price: event.target.value === "" ? undefined : event.target.valueAsNumber,
                            })} />
                        </label>
                        <label className="grid min-w-0 gap-1 text-sm">דקות
                          <input className={input} aria-label={`דקות עבור ${service.name} אצל ${label}`} type="number" min={15} max={360} placeholder={String(service.durationMinutes)}
                            value={offer.durationMinutes ?? ""} onChange={event => setOffer(service.id, {
                              ...offer, durationMinutes: event.target.value === "" ? undefined : event.target.valueAsNumber,
                            })} />
                        </label>
                      </>}
                    </div>
                  );
                })}
              </div>}
              <label className="font-bold">
                <input type="checkbox" className="focus-ring" checked={!!hours} onChange={event => update({ hours: event.target.checked ? defaults : undefined })} /> שעות עבודה אישיות במקום שעות העסק
              </label>
              {hours && defaults.map(({ dayOfWeek }) => {
                const day = dayNames[dayOfWeek];
                const rule = hours.find(item => item.dayOfWeek === dayOfWeek) ??
                  { dayOfWeek, isActive: false, startTime: "09:00", endTime: "17:00" };
                function patchHours(patch: Partial<typeof rule>) {
                  update({ hours: [...(hours ?? []).filter(item => item.dayOfWeek !== dayOfWeek), { ...rule, ...patch }] });
                }
                return (
                  <div className="grid items-center gap-2 sm:grid-cols-3" key={day}>
                    <label><input type="checkbox" className="focus-ring" checked={rule.isActive}
                      onChange={event => patchHours({ isActive: event.target.checked })} /> {day}</label>
                    {rule.isActive && <>
                      <input type="time" required className={input} aria-label={`תחילת יום ${day} אצל ${label}`} value={rule.startTime}
                        onChange={event => patchHours({ startTime: event.target.value })} />
                      <input type="time" required className={input} aria-label={`סיום יום ${day} אצל ${label}`} value={rule.endTime}
                        onChange={event => patchHours({ endTime: event.target.value })} />
                    </>}
                  </div>
                );
              })}
            </div>
          );
        })}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={input} ref={addButton} onClick={add}>+ הוספת עובד</button>
          {!!team.length && <button className="focus-ring rounded-lg bg-primary px-5 py-3 font-bold text-white" type="submit">
            {saving ? "שומר..." : "שמירת צוות"}
          </button>}
        </div>
      </fieldset>
    </form>
  );
}
