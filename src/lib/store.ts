import { providers, publicServices, serviceFor } from "./staff";
import { clientStore } from "./client-store";
import { todayKey } from "./format";
import { promises as fs } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { seedStore } from "@/lib/seed-data";
import type {
  AvailabilityRule,
  Booking,
  BookingStatus,
  BookeasyStore,
  Business,
  BusinessBundle,
  DemoRequest,
  Service,
  Slot,
  StaffMember,
} from "@/lib/types";

const DATA_FILE = process.env.BOOKEASY_DATA_FILE
  ? path.resolve(process.env.BOOKEASY_DATA_FILE)
  : path.join(process.cwd(), "data", "bookeasy.json");

let writeQueue: Promise<unknown> = Promise.resolve();

function cloneStore(store: BookeasyStore): BookeasyStore {
  return JSON.parse(JSON.stringify(store)) as BookeasyStore;
}

function isEmptyStore(store: BookeasyStore) {
  return !store.businesses.length && !store.services.length;
}

async function ensureDataFile() {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });

  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, JSON.stringify(seedStore, null, 2), "utf8");
  }
}

export async function readStore(): Promise<BookeasyStore> {
  if (process.env.CLIENT_CONFIG) return clientStore(store => store, false);
  await ensureDataFile();
  const content = await fs.readFile(DATA_FILE, "utf8");
  const parsed = JSON.parse(content) as BookeasyStore;

  if (isEmptyStore(parsed)) {
    const seeded = cloneStore(seedStore);
    await writeStore(seeded);
    return seeded;
  }

  return parsed;
}

export async function writeStore(store: BookeasyStore) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tempFile = `${DATA_FILE}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(store, null, 2), "utf8");
  await fs.rename(tempFile, DATA_FILE);
}

export async function updateStore<T>(mutator: (store: BookeasyStore) => T) {
  if (process.env.CLIENT_CONFIG) return clientStore(mutator, true);
  const run = async () => {
    const store = await readStore();
    const result = await mutator(store);
    await writeStore(store);
    return result;
  };

  const current = writeQueue.then(run, run);
  writeQueue = current.catch(() => undefined);
  return current;
}

export function makeId(prefix: string) {
  const randomPart =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);

  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function minutesFromTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function timeFromMinutes(total: number) {
  const hours = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const minutes = (total % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function rangesOverlap(startA: string, endA: string, startB: string, endB: string) {
  return minutesFromTime(startA) < minutesFromTime(endB) && minutesFromTime(endA) > minutesFromTime(startB);
}

export async function getBusinessBundle(slug: string): Promise<BusinessBundle | null> {
  const store = await readStore();
  const business = store.businesses.find((item) => item.slug === slug && item.isActive);

  if (!business) {
    return null;
  }

  return {
    business: { ...business, staff: business.staff?.filter(member => member.isActive) },
    services: publicServices(business, store.services.filter(service => service.businessId === business.id)),
    availabilityRules: store.availabilityRules.filter((rule) => rule.businessId === business.id),
    bookings: store.bookings.filter((booking) => booking.businessId === business.id),
  };
}

export async function getAdminBusinessBundle(businessId = "biz_barber"): Promise<BusinessBundle | null> {
  const store = await readStore();
  const business = store.businesses.find((item) => item.id === businessId);

  if (!business) {
    return null;
  }

  return {
    business,
    services: store.services.filter((service) => service.businessId === business.id),
    availabilityRules: store.availabilityRules.filter((rule) => rule.businessId === business.id),
    bookings: store.bookings.filter((booking) => booking.businessId === business.id),
  };
}

export async function saveStaff(businessId: string, staff: StaffMember[], revision: number) {
  return updateStore(store => {
    const business = store.businesses.find(item => item.id === businessId);
    if (!business || (business.staffRevision ?? 0) !== revision) throw new Error("רעננו את הדף ונסו שוב");
    const existing = business.staff ?? [];
    if (existing.some(old => !staff.some(member => member.id === old.id))) {
      throw new Error("אפשר להשבית עובד ולשמור את היסטוריית התורים שלו");
    }
    const ids = new Set(store.services.filter(service => service.businessId === businessId).map(service => service.id));
    if (staff.some(member => member.services?.some(item => !ids.has(item.serviceId)))) {
      throw new Error("אחד השירותים אינו קיים בעסק");
    }
    const first = staff.find(member => member.isActive);
    if (!first) throw new Error("יש להשאיר לפחות עובד פעיל אחד");
    for (const booking of store.bookings) {
      if (booking.businessId === businessId && !booking.staffId) {
        booking.staffId = first.id;
        booking.staffName = first.name;
      }
    }
    business.staff = staff;
    business.staffRevision = revision + 1;
    business.updatedAt = new Date().toISOString();
    return business;
  });
}

function resolveProvider(business: Business, service: Service, staffId?: string) {
  if (!business.staff?.length && !staffId) return { service, member: undefined };
  const choices = providers(business, service);
  const member = staffId ? choices.find(item => item.id === staffId) : choices.length === 1 ? choices[0] : undefined;
  if (!member) return null;
  return { service: serviceFor(service, member), member };
}

export async function getSlotsForService(businessId: string, serviceId: string, date: string, staffId?: string): Promise<Slot[]> {
  const store = await readStore();
  const service = store.services.find((item) => item.id === serviceId && item.businessId === businessId && item.isActive);
  const business = store.businesses.find((item) => item.id === businessId && item.isActive);

  if (!service || !business) {
    return [];
  }

  const choice = resolveProvider(business, service, staffId);
  return choice ? createSlots(store, businessId, choice.service, date, choice.member) : [];
}

export function createSlots(store: BookeasyStore, businessId: string, service: Service, date: string, member?: StaffMember): Slot[] {
  const today = todayKey();
  const requested = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(requested) || new Date(requested).toISOString().slice(0, 10) !== date ||
      date < today || requested > Date.parse(today) + 90 * 86400000) return [];
  const now = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit" });
  const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
  const closedAllDay = store.availabilityExceptions.some(
    (item) => item.businessId === businessId && item.date === date && item.type === "closed" && !item.startTime,
  );

  if (closedAllDay) {
    return [];
  }

  const schedule = member?.hours ?? store.availabilityRules.filter(rule => rule.businessId === businessId);
  const rules = schedule.filter(rule => rule.dayOfWeek === dayOfWeek && rule.isActive);

  const slots = rules.flatMap((rule) => {
    const start = minutesFromTime(rule.startTime);
    const end = minutesFromTime(rule.endTime);
    const latestStart = end - service.durationMinutes;
    const generated: Slot[] = [];

    for (let minute = start; minute <= latestStart; minute += 30) {
      const startTime = timeFromMinutes(minute);
      const endTime = timeFromMinutes(minute + service.durationMinutes);
      if (date === today && startTime <= now) continue;
      generated.push({
        date,
        startTime,
        endTime,
        available: isSlotAvailable(store, businessId, date, startTime, endTime, member?.id),
      });
    }

    return generated;
  });

  return slots;
}

function isActiveBooking(status: BookingStatus) {
  return status === "pending" || status === "confirmed";
}

function closedOverlaps(store: BookeasyStore, businessId: string, date: string, startTime: string, endTime: string) {
  return store.availabilityExceptions.filter(item =>
    item.businessId === businessId && item.date === date && item.type === "closed" &&
    (!item.startTime || !item.endTime || rangesOverlap(startTime, endTime, item.startTime, item.endTime))
  );
}

function hasBookingOverlap(store: BookeasyStore, businessId: string, date: string, startTime: string, endTime: string, staffId?: string, excludeId?: string) {
  return store.bookings.some(booking =>
    booking.id !== excludeId && booking.businessId === businessId && booking.date === date &&
    booking.staffId === staffId && isActiveBooking(booking.status) &&
    rangesOverlap(startTime, endTime, booking.startTime, booking.endTime)
  );
}

export function isSlotAvailable(store: BookeasyStore, businessId: string, date: string, startTime: string, endTime: string, staffId?: string) {
  return !closedOverlaps(store, businessId, date, startTime, endTime).length &&
    !hasBookingOverlap(store, businessId, date, startTime, endTime, staffId);
}

export async function createBooking(input: {
  staffId?: string;
  quotedPrice?: number;
  quotedDuration?: number;
  businessId: string;
  serviceId: string;
  date: string;
  startTime: string;
  customerName: string;
  customerPhone: string;
  notes?: string;
}) {
  return updateStore((store) => {
    const business = store.businesses.find((item) => item.id === input.businessId && item.isActive);
    const service = store.services.find(
      (item) => item.id === input.serviceId && item.businessId === input.businessId && item.isActive,
    );

    if (!business || !service) {
      throw new Error("השירות שבחרת לא זמין כרגע");
    }

    const choice = resolveProvider(business, service, input.staffId);
    if (!choice) throw new Error("בחרו נותן שירות זמין");
    if ((input.quotedPrice !== undefined && input.quotedPrice !== choice.service.price) ||
        (input.quotedDuration !== undefined && input.quotedDuration !== choice.service.durationMinutes)) {
      throw new Error("פרטי השירות השתנו. רעננו את הדף לפני ההזמנה");
    }
    const slots = createSlots(store, input.businessId, choice.service, input.date, choice.member);
    const slot = slots.find((item) => item.startTime === input.startTime);

    if (!slot || !slot.available) {
      throw new Error("השעה הזו כבר לא פנויה. כדאי לבחור שעה אחרת");
    }

    const timestamp = new Date().toISOString();
    const booking: Booking = {
      id: makeId("book"),
      businessId: input.businessId,
      serviceId: input.serviceId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      notes: input.notes ?? "",
      date: input.date,
      startTime: input.startTime,
      endTime: slot.endTime,
      staffId: choice.member?.id,
      staffName: choice.member?.name,
      price: choice.service.price,
      status: "confirmed",
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    store.bookings.unshift(booking);
    return booking;
  });
}

export async function createDemoRequest(input: Omit<DemoRequest, "id" | "status" | "createdAt">) {
  return updateStore((store) => {
    const request: DemoRequest = {
      id: makeId("demo"),
      status: "new",
      createdAt: new Date().toISOString(),
      ...input,
    };

    store.demoRequests.unshift(request);
    return request;
  });
}

// Confirmation identifies this exact reservation and the current exception; it is
// not an authorization credential. Only the authenticated admin PATCH can use it.
export class ReactivationWarning extends Error {
  constructor(message: string, public readonly confirmation: string) {
    super(message);
    this.name = "ReactivationWarning";
  }
}

function validateReactivation(store: BookeasyStore, booking: Booking, confirmation?: string) {
  const business = store.businesses.find(item => item.id === booking.businessId && item.isActive);
  const service = store.services.find(item =>
    item.id === booking.serviceId && item.businessId === booking.businessId && item.isActive);
  if (!business || !service) throw new Error("אי אפשר להחזיר את התור: העסק או השירות אינם פעילים. יש לבחור שירות זמין מחדש");
  const provider = resolveProvider(business, service, booking.staffId);
  if (!provider || provider.member?.id !== booking.staffId) {
    throw new Error("אי אפשר להחזיר את התור: העובד המקורי אינו זמין לשירות. יש להפעיל אותו מחדש או לקבוע תור חדש");
  }

  const today = todayKey();
  const requested = Date.parse(booking.date + "T00:00:00Z");
  const now = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit" });
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!Number.isFinite(requested) || new Date(requested).toISOString().slice(0, 10) !== booking.date ||
      booking.date < today || requested > Date.parse(today) + 90 * 86400000 ||
      !time.test(booking.startTime) || !time.test(booking.endTime) ||
      booking.startTime >= booking.endTime || (booking.date === today && booking.startTime <= now)) {
    throw new Error("אי אפשר להחזיר תור שעבר או שמועדו אינו תקין");
  }
  const reservedMinutes = minutesFromTime(booking.endTime) - minutesFromTime(booking.startTime);
  if (reservedMinutes < provider.service.durationMinutes) {
    throw new Error("משך השירות כיום ארוך יותר מהתור המקורי. יש לקבוע תור חדש באורך המתאים");
  }
  if (hasBookingOverlap(store, booking.businessId, booking.date, booking.startTime, booking.endTime, booking.staffId, booking.id)) {
    throw new Error("השעה כבר תפוסה. אי אפשר ליצור תור כפול לאותו עובד");
  }

  const dayOfWeek = new Date(booking.date + "T12:00:00Z").getUTCDay();
  const schedule = (provider.member?.hours ?? store.availabilityRules.filter(rule => rule.businessId === business.id))
    .filter(rule => rule.dayOfWeek === dayOfWeek && rule.isActive);
  const scheduled = schedule.some(rule => rule.startTime <= booking.startTime && rule.endTime >= booking.endTime &&
    (minutesFromTime(booking.startTime) - minutesFromTime(rule.startTime)) % 30 === 0);
  const closures = closedOverlaps(store, business.id, booking.date, booking.startTime, booking.endTime);
  const warnings = [];
  if (!scheduled) warnings.push("התור חורג משעות העבודה או מהשעות הפנויות המוגדרות");
  if (closures.length) warnings.push("התור חופף לזמן שסומן כסגור");
  if (reservedMinutes !== provider.service.durationMinutes) warnings.push("משך השירות השתנה; התור ישמור על משכו המקורי");
  if (!warnings.length) return;

  const currentConfirmation = createHash("sha256").update(JSON.stringify({
    id: booking.id, updatedAt: booking.updatedAt, status: booking.status,
    businessId: booking.businessId, serviceId: booking.serviceId, staffId: booking.staffId,
    date: booking.date, startTime: booking.startTime, endTime: booking.endTime, price: booking.price,
    schedule, closures, duration: provider.service.durationMinutes, warnings,
  })).digest("hex");
  if (confirmation !== currentConfirmation) {
    throw new ReactivationWarning(warnings.join(". ") + ". האם להחזיר את התור למועד המקורי בכל זאת?", currentConfirmation);
  }
}

export async function updateBookingStatus(id: string, status: BookingStatus, confirmation?: string) {
  return updateStore((store) => {
    const booking = store.bookings.find((item) => item.id === id);
    if (!booking) throw new Error("ההזמנה לא נמצאה");
    // Existing active appointments remain active even if working hours later change.
    if (booking.status === status) return booking;
    if (isActiveBooking(status) && !isActiveBooking(booking.status)) {
      validateReactivation(store, booking, confirmation);
    }
    booking.status = status;
    booking.updatedAt = new Date().toISOString();
    return booking;
  });
}

export async function addService(input: Omit<Service, "id" | "createdAt" | "updatedAt">) {
  return updateStore((store) => {
    const timestamp = new Date().toISOString();
    const service: Service = {
      id: makeId("srv"),
      createdAt: timestamp,
      updatedAt: timestamp,
      ...input,
    };

    if (!store.businesses.some(item => item.id === service.businessId)) throw new Error("עסק לא תקין");
    store.services.unshift(service);
    return service;
  });
}

export async function patchService(id: string, patch: Partial<Omit<Service, "id" | "createdAt">>) {
  return updateStore((store) => {
    const service = store.services.find((item) => item.id === id);

    if (!service) {
      throw new Error("השירות לא נמצא");
    }

    if (patch.businessId && patch.businessId !== service.businessId) throw new Error("עסק לא תקין");
    Object.assign(service, patch, { updatedAt: new Date().toISOString() });
    return service;
  });
}

export async function deleteService(id: string) {
  return updateStore((store) => {
    const serviceIndex = store.services.findIndex((item) => item.id === id);

    if (serviceIndex === -1) {
      throw new Error("השירות לא נמצא");
    }

    const hasActiveBookings = store.bookings.some(
      (booking) => booking.serviceId === id && booking.status !== "cancelled" && booking.status !== "completed",
    );

    if (hasActiveBookings) {
      store.services[serviceIndex].isActive = false;
      store.services[serviceIndex].updatedAt = new Date().toISOString();
      return { deleted: false, deactivated: true };
    }

    const business = store.businesses.find(item => item.id === store.services[serviceIndex].businessId);
    if (business?.staff) {
      for (const member of business.staff) {
        member.services = member.services?.filter(item => item.serviceId !== id);
      }
      business.staffRevision = (business.staffRevision ?? 0) + 1;
    }
    store.services.splice(serviceIndex, 1);
    return { deleted: true, deactivated: false };
  });
}

export async function replaceAvailabilityRules(businessId: string, rules: Array<Omit<AvailabilityRule, "id"> & { id?: string }>) {
  return updateStore((store) => {
    store.availabilityRules = [
      ...store.availabilityRules.filter((rule) => rule.businessId !== businessId),
      ...rules.map((rule) => ({
        ...rule,
        id: rule.id || makeId("av"),
        businessId,
      })),
    ];

    return store.availabilityRules.filter((rule) => rule.businessId === businessId);
  });
}

export async function patchBusiness(businessId: string, patch: Partial<Business>) {
  return updateStore((store) => {
    const business = store.businesses.find((item) => item.id === businessId);

    if (!business) {
      throw new Error("העסק לא נמצא");
    }

    if (patch.slug && store.businesses.some((item) => item.id !== businessId && item.slug === patch.slug)) {
      throw new Error("הלינק הזה כבר תפוס על ידי עסק אחר");
    }

    Object.assign(business, patch, { updatedAt: new Date().toISOString() });
    return business;
  });
}

export async function getAdminSummary(businessId = "biz_barber") {
  const store = await readStore();
  const business = store.businesses.find((item) => item.id === businessId) ?? store.businesses[0];
  const services = store.services.filter((service) => service.businessId === business.id);
  const bookings = store.bookings.filter((booking) => booking.businessId === business.id);
  const activeBookings = bookings.filter((booking) => booking.status !== "cancelled");
  const serviceCounts = services.map((service) => ({
    service,
    count: bookings.filter((booking) => booking.serviceId === service.id).length,
  }));
  const popular = serviceCounts.sort((a, b) => b.count - a.count)[0]?.service.name ?? "אין עדיין נתונים";
  const today = todayKey();

  return {
    businesses: store.businesses,
    business,
    services,
    bookings,
    availabilityRules: store.availabilityRules.filter((rule) => rule.businessId === business.id),
    demoRequests: store.demoRequests,
    cards: {
      totalBookings: bookings.length,
      upcomingBookings: activeBookings.filter((booking) => booking.date >= today).length,
      popularService: popular,
      newDemoRequests: store.demoRequests.filter((request) => request.status === "new").length,
    },
  };
}
