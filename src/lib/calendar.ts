import { incomeReport } from "./income";
import { todayKey } from "./format";
import { providers, serviceFor } from "./staff";
import { createSlots, minutesFromTime, readStore } from "./store";

type Opening = {
  kind: "free";
  startTime: string;
  staffId?: string;
  staffName?: string;
  services: { id: string; name: string; minutes: number; price: number }[];
};

export async function getCalendarDay(businessId: string, date: string) {
  const store = await readStore();
  const business = store.businesses.find(item => item.id === businessId);
  if (!business) return null;

  // One snapshot for both sides of the diary, including simultaneous appointments.
  const bookings = store.bookings.filter(b => b.businessId === businessId && b.date === date && b.status !== "cancelled");
  const exceptions = store.availabilityExceptions.filter(e => e.businessId === businessId && e.date === date);
  const dayStore = { ...store, bookings, availabilityExceptions: exceptions };
  const services = store.services.filter(s => s.businessId === businessId);
  const report = process.env.CLIENT_CONFIG && businessId === "client" ? incomeReport(store, businessId, date) : null;
  const payments = new Map(report?.rows.filter(row => !row.archived).map(row => [row.id, row]));
  const cash = report?.rows.map(row => ({
    workerId: row.workerId,
    received: row.paidOn === date ? row.amount ?? 0 : 0,
    refunded: row.refundedOn === date ? row.amount ?? 0 : 0,
  })).filter(item => item.received || item.refunded);
  const appointments = bookings.map(b => ({
    kind: "booked" as const,
    id: b.id,
    payment: payments.get(b.id),
    startTime: b.startTime,
    endTime: b.endTime,
    minutes: minutesFromTime(b.endTime) - minutesFromTime(b.startTime),
    staffId: b.staffId,
    staffName: b.staffName,
    customer: b.customerName,
    phone: b.customerPhone,
    notes: b.notes,
    service: services.find(s => s.id === b.serviceId)?.name ?? "שירות שהוסר",
    price: b.price,
    status: b.status,
  }));

  // A start is counted once per worker even when several treatments fit.
  const openings = new Map<string, Opening>();
  for (const service of services) {
    if (!business.isActive || !service.isActive) continue;
    const team = business.staff?.length ? providers(business, service) : [undefined];
    for (const member of team) {
      const offer = serviceFor(service, member);
      for (const slot of createSlots(dayStore, businessId, offer, date, member)) {
        if (!slot.available) continue;
        const key = (member?.id ?? "") + ":" + slot.startTime;
        const entry: Opening = openings.get(key) ?? {
          kind: "free", startTime: slot.startTime, staffId: member?.id, staffName: member?.name, services: [],
        };
        entry.services.push({ id: offer.id, name: offer.name, minutes: offer.durationMinutes, price: offer.price });
        openings.set(key, entry);
      }
    }
  }

  const today = todayKey();
  const weekday = new Date(date + "T00:00:00Z").getUTCDay();
  const hours = store.availabilityRules.filter(rule => rule.businessId === businessId);
  const blocked = exceptions.filter(e => e.type === "closed");
  const closed = !business.isActive || blocked.some(e => !e.startTime || !e.endTime);
  const workers = (business.staff ?? []).map(member => ({
    id: member.id,
    name: member.name,
    closed: closed || !member.isActive || !(member.hours ?? hours).some(rule => rule.dayOfWeek === weekday && rule.isActive),
  }));
  const breaks = blocked.flatMap(e => e.startTime && e.endTime ? [{
    kind: "closed" as const, id: e.id, startTime: e.startTime, endTime: e.endTime,
  }] : []);
  return {
    date, today, workers, cash,
    closed: closed || (workers.length ? workers.every(w => w.closed) : !hours.some(r => r.dayOfWeek === weekday && r.isActive)),
    rows: [...appointments, ...breaks, ...openings.values()].sort((a, b) => a.startTime.localeCompare(b.startTime)),
  };
}

export type CalendarDay = NonNullable<Awaited<ReturnType<typeof getCalendarDay>>>;
