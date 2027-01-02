"use client";

import { useRouter } from "next/navigation";
import type { IncomeReport, IncomeRow } from "@/lib/income";
import { PaymentDialog } from "./PaymentDialog";
import { IncomeTab } from "./IncomeTab";
import { CalendarTab } from "./CalendarTab";
import { StaffTab } from "./StaffTab";
import Link from "next/link";
import { FormEvent, useMemo, useRef, useState } from "react";
import {
  BadgeDollarSign,
  CalendarClock,
  CalendarDays,
  Check,
  ClipboardList,
  ExternalLink,
  Eye,
  LayoutDashboard,
  LinkIcon,
  Plus,
  Save,
  Settings,
  ToggleLeft,
  Trash2,
  Users,
} from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { BusinessIcon, businessIconOptions } from "@/components/ui/BusinessIcon";
import { todayKey, bookingStatusLabels, dayNames, formatDuration, formatPrice } from "@/lib/format";
import { launchPlan } from "@/lib/pricing";
import type { AvailabilityRule, Booking, BookingStatus, Business, DemoRequest, Service } from "@/lib/types";

type SummaryCards = {
  totalBookings: number;
  upcomingBookings: number;
  popularService: string;
  newDemoRequests: number;
};

type DashboardInitialData = {
  businesses: Business[];
  business: Business;
  services: Service[];
  bookings: Booking[];
  availabilityRules: AvailabilityRule[];
  demoRequests: DemoRequest[];
  cards: SummaryCards;
};

type DashboardShellProps = {
  clientMode: boolean;
  initialData: DashboardInitialData;
};

type Tab = "income" | "calendar" | "staff" | "overview" | "bookings" | "services" | "availability" | "profile";

const tabs: Array<{ id: Tab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "סקירה", icon: LayoutDashboard },
  { id: "calendar", label: "יומן", icon: CalendarClock },
  { id: "bookings", label: "הזמנות", icon: ClipboardList },
  { id: "income", label: "הכנסות", icon: BadgeDollarSign },
  { id: "services", label: "שירותים", icon: Settings },
  { id: "staff", label: "צוות ויומנים", icon: Users },
  { id: "availability", label: "זמינות", icon: CalendarDays },
  { id: "profile", label: "עמוד העסק", icon: LinkIcon },
];

const toneOptions: Array<{ value: Business["coverTone"]; label: string }> = [
  { value: "teal", label: "ירוק מקצועי" },
  { value: "rose", label: "ורוד עדין" },
  { value: "blue", label: "כחול רגוע" },
];

const categoryOptions: Array<{ value: Business["category"]; label: string }> = [
  { value: "barber", label: "מספרה / ברבר" },
  { value: "nails", label: "קוסמטיקה / ציפורניים" },
  { value: "clinic", label: "קליניקה" },
  { value: "fitness", label: "אימון אישי" },
  { value: "other", label: "אחר" },
];

const emptyService = {
  name: "",
  description: "",
  price: 120,
  durationMinutes: 45,
};


export function DashboardShell({ initialData, clientMode }: DashboardShellProps) {
  const router = useRouter();
  const panel = useRef<HTMLElement>(null);
  const messageTimer = useRef<number | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [business, setBusiness] = useState(initialData.business);
  const [services, setServices] = useState(initialData.services);
  const [bookings, setBookings] = useState(initialData.bookings);
  const [availabilityRules, setAvailabilityRules] = useState(initialData.availabilityRules);
  const [demoRequests] = useState(initialData.demoRequests);
  const [cards, setCards] = useState(initialData.cards);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const bookingLink = clientMode ? "/" : `/b/${business.slug}`;
  const today = todayKey();
  const todayBookings = bookings.filter((booking) => booking.date === today && booking.status !== "cancelled");
  const upcomingBookings = bookings.filter((booking) => booking.date >= today && booking.status !== "cancelled");

  async function refreshSummary() {
    const response = await fetch(`/api/admin/summary?businessId=${business.id}`);
    const data = (await response.json()) as DashboardInitialData & { error?: string };

    if (!response.ok) {
      setError(data.error ?? "לא הצלחנו לרענן את הנתונים");
      return;
    }

    setBusiness(data.business);
    setServices(data.services);
    setBookings(data.bookings);
    setAvailabilityRules(data.availabilityRules);
    setCards(data.cards);
  }

  function openTab(tab: Tab) {
    setActiveTab(tab);
    // Enter the new panel after React has updated its accessible name and content.
    requestAnimationFrame(() => {
      const region = panel.current;
      if (!region) return;
      region.focus({ preventScroll: true });
      const top = region.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight / 2) region.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  function notify(text: string) {
    setError("");
    setMessage(text);
    window.clearTimeout(messageTimer.current);
    messageTimer.current = window.setTimeout(() => setMessage(""), 5000);
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-line bg-white">
        <div className="container-shell flex flex-col gap-4 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <span className="icon-tile size-12">
              <BusinessIcon value={business.businessIcon} className="size-6" />
            </span>
            <div>
              <p className="text-sm font-bold text-primary">לוח ניהול</p>
              <h1 className="text-3xl font-extrabold text-foreground">{business.name}</h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {!clientMode && <select
              value={business.id}
              onChange={(event) => {
                router.push(`/dashboard?businessId=${event.target.value}`);
              }}
              className="focus-ring min-h-11 max-w-full rounded-[8px] border border-line bg-white px-3 py-2 text-sm font-bold text-foreground"
              aria-label="בחירת עסק לעריכה"
            >
              {initialData.businesses.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>}
            <CopyButton value={bookingLink} label="העתק לינק הזמנות" />
            <a
              href={`/b/${business.slug}`}
              target="_blank"
              className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-[8px] bg-primary px-4 py-2 text-sm font-bold text-white"
            >
              <Eye size={17} aria-hidden="true" />
              תצוגה מקדימה<span className="sr-only"> בחלון חדש</span>
            </a>
          </div>
        </div>
      </header>

      <div className="container-shell grid gap-6 py-6 lg:grid-cols-[240px_1fr]">
        <aside className="h-fit rounded-[8px] border border-line bg-white p-2 lg:sticky lg:top-4">
          <nav aria-label="ניווט בלוח הניהול" className="grid gap-1">
            {tabs.filter(tab => clientMode || tab.id !== "income").map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  id={`dashboard-${tab.id}`}
                  aria-controls="dashboard-panel"
                  aria-pressed={activeTab === tab.id}
                  onClick={() => openTab(tab.id)}
                  className={`focus-ring flex min-h-11 items-center gap-3 rounded-[8px] px-3 py-2 text-right font-bold transition ${
                    activeTab === tab.id ? "bg-[#e8f3ef] text-primary" : "text-muted hover:bg-[#f4f7f5] hover:text-foreground"
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <section ref={panel} id="dashboard-panel" tabIndex={-1} aria-labelledby={`dashboard-${activeTab}`}
          className="focus-ring grid min-w-0 gap-5 scroll-mt-4">
          <p role="status" className={message ? "rounded-[8px] bg-emerald-50 px-4 py-3 font-bold text-emerald-800" : "sr-only"}>{message}</p>
          <p role="alert" className={error ? "rounded-[8px] bg-red-50 px-4 py-3 font-bold text-red-700" : "sr-only"}>{error}</p>

          {activeTab === "overview" ? (
            <OverviewTab clientMode={clientMode}
              cards={cards}
              todayBookings={todayBookings}
              upcomingBookings={upcomingBookings}
              services={services}
              demoRequests={demoRequests}
              business={business}
              bookingLink={bookingLink}
            />
          ) : null}

          {clientMode && activeTab === "income" && <IncomeTab businessId={business.id} />}

          {activeTab === "calendar" && <CalendarTab business={business} changed={refreshSummary} />}

          {activeTab === "bookings" ? (
            <BookingsTab business={business} cancelInLedger={clientMode ? refreshSummary : undefined}
              bookings={bookings}
              services={services}
              onStatusChange={async (id, status) => {
                const response = await fetch(`/api/admin/bookings/${id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ status }),
                });
                const data = (await response.json()) as { error?: string };

                if (!response.ok) {
                  setError(data.error ?? "לא הצלחנו לעדכן סטטוס");
                  return;
                }

                await refreshSummary();
                notify("סטטוס ההזמנה עודכן");
              }}
            />
          ) : null}

          {activeTab === "services" ? (
            <ServicesTab
              businessId={business.id}
              services={services}
              setServices={setServices}
              refreshSummary={refreshSummary}
              notify={notify}
              setError={setError}
            />
          ) : null}

          {activeTab === "staff" && (
            <StaffTab key={business.staffRevision ?? 0} business={business} services={services}
              rules={availabilityRules} refreshSummary={refreshSummary} notify={notify} />
          )}

          {activeTab === "availability" ? (
            <AvailabilityTab
              businessId={business.id}
              rules={availabilityRules}
              setRules={setAvailabilityRules}
              refreshSummary={refreshSummary}
              notify={notify}
              setError={setError}
            />
          ) : null}

          {activeTab === "profile" ? (
            <ProfileTab
              business={business}
              setBusiness={setBusiness}
              bookingLink={bookingLink}
              notify={notify}
              setError={setError}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}

function OverviewTab({
  clientMode,
  cards,
  todayBookings,
  upcomingBookings,
  services,
  demoRequests,
  business,
  bookingLink,
}: {
  cards: SummaryCards;
  clientMode: boolean;
  todayBookings: Booking[];
  upcomingBookings: Booking[];
  services: Service[];
  demoRequests: DemoRequest[];
  business: Business;
  bookingLink: string;
}) {
  return (
    <>
      {!clientMode && <LaunchPriceNotice />}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["סך כל ההזמנות", cards.totalBookings],
          ["הזמנות קרובות", cards.upcomingBookings],
          ["השירות הכי פופולרי", cards.popularService],
          clientMode ? ["תורים להיום", todayBookings.length] : ["בקשות דמו חדשות", cards.newDemoRequests],
        ].map(([label, value]) => (
          <article key={label} className="soft-card rounded-[8px] p-5">
            <p className="text-sm font-bold text-muted">{label}</p>
            <p className="mt-3 text-3xl font-extrabold text-foreground">{value}</p>
          </article>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
        <Panel title="הזמנות להיום" icon={CalendarClock}>
          {todayBookings.length ? (
            <BookingList bookings={todayBookings} services={services} compact />
          ) : (
            <EmptyState title="אין הזמנות להיום" text="כשייכנסו הזמנות להיום הן יופיעו כאן." />
          )}
        </Panel>

        <Panel title="הזמנות קרובות" icon={ClipboardList}>
          {upcomingBookings.length ? (
            <BookingList bookings={upcomingBookings.slice(0, 5)} services={services} compact />
          ) : (
            <EmptyState title="אין הזמנות קרובות" text="זה מקום טוב לראות מה מחכה לך השבוע." />
          )}
        </Panel>
      </div>

      <div className={clientMode ? "grid gap-5" : "grid gap-5 xl:grid-cols-[0.8fr_1.2fr]"}>
        {!clientMode && <Panel title="בקשות דמו חדשות" icon={ClipboardList}>
          {demoRequests.length ? (
            <div className="grid gap-3">
              {demoRequests.slice(0, 3).map((request) => (
                <div key={request.id} className="rounded-[8px] border border-line bg-[#f4f7f5] p-4">
                  <p className="font-extrabold">{request.ownerName}</p>
                  <p className="mt-1 text-sm text-muted">
                    {request.businessType} · <span className="ltr inline-block">{request.phone}</span>
                  </p>
                  {request.message ? <p className="mt-2 text-sm leading-6 text-muted">{request.message}</p> : null}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="אין בקשות דמו" text="הטופס בדף הנחיתה יזין לכאן בקשות חדשות." />
          )}
        </Panel>}

        <Panel title="תצוגה מקדימה של דף ההזמנות" icon={Eye}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">כך נראה הלינק שהלקוחות יקבלו.</p>
            <a className="focus-ring inline-flex items-center gap-2 rounded-[8px] font-bold text-primary" href={`/b/${business.slug}`} target="_blank">
              פתיחה בחלון חדש
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="h-[460px] overflow-hidden rounded-[8px] border border-line bg-white">
            <iframe title="תצוגה מקדימה של דף ההזמנות" src={bookingLink || `/b/${business.slug}`} className="h-full w-full" />
          </div>
        </Panel>
      </div>
    </>
  );
}

function BookingsTab({
  cancelInLedger,
  business,
  bookings,
  services,
  onStatusChange,
}: {
  bookings: Booking[];
  services: Service[];
  business: Business;
  cancelInLedger?: () => Promise<void>;
  onStatusChange: (id: string, status: BookingStatus) => Promise<void>;
}) {
  const [filter, setFilter] = useState<"upcoming" | "past" | "all">("upcoming");
  const today = todayKey();
  const [staffId, setStaffId] = useState("");
  const [cancelling, setCancelling] = useState<{ row: IncomeRow; today: string }>();
  const [notice, setNotice] = useState("");
  async function change(booking: Booking, status: BookingStatus) {
    setNotice("");
    if (!cancelInLedger || status !== "cancelled") return onStatusChange(booking.id, status);
    try {
      const response = await fetch("/api/admin/income?businessId=client&period=" + booking.date.slice(0, 7), { cache: "no-store" });
      if (!response.ok) throw new Error();
      const report: IncomeReport = await response.json();
      const row = report.rows.find(item => item.id === booking.id && !item.archived);
      if (!row || row.status === "cancelled") throw new Error();
      setCancelling({row, today: report.today});
    } catch {
      setNotice("לא ניתן לאמת את מצב התשלום. רעננו את ההזמנות");
    }
  }
  const filteredBookings = bookings.filter((booking) => {
    if (staffId && booking.staffId !== staffId) return false;
    if (filter === "upcoming") {
      return booking.date >= today;
    }
    if (filter === "past") {
      return booking.date < today;
    }
    return true;
  });

  return (
    <Panel title="ניהול הזמנות" icon={ClipboardList}>
      {notice && <p role="status">{notice}</p>}
      {cancelling && <PaymentDialog {...cancelling} mode="cancel" close={message => {
        setCancelling(undefined);
        if (message) setNotice(message);
        void cancelInLedger?.().catch(() => setNotice("רעננו את ההזמנות"));
      }} />}
      {business.staff?.length ? (
        <select className="focus-ring mb-4 max-w-full rounded-lg border border-line bg-white p-3" aria-label="סינון לפי עובד"
          value={staffId} onChange={event => setStaffId(event.target.value)}>
          <option value="">כל העובדים</option>
          {business.staff.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
        </select>
      ) : null}
      <div role="group" aria-label="סינון הזמנות לפי מועד" className="mb-4 flex flex-wrap gap-2">
        {[
          ["upcoming", "קרובות"],
          ["past", "קודמות"],
          ["all", "הכול"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value as "upcoming" | "past" | "all")}
            className={`focus-ring rounded-[8px] px-4 py-2 text-sm font-bold ${
              filter === value ? "bg-primary text-white" : "border border-line bg-white text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="sr-only" role="status">מספר ההזמנות המוצגות {filteredBookings.length}</p>
      {filteredBookings.length ? (
        <div role="region" aria-label="טבלת הזמנות, ניתן לגלול לצדדים" tabIndex={0} className="focus-ring overflow-x-auto">
          <table aria-label="הזמנות" className="w-full min-w-[760px] border-separate border-spacing-0 text-right">
            <thead>
              <tr className="text-sm text-muted">
                <th scope="col" className="border-b border-line px-3 py-3">לקוח</th>
                <th scope="col" className="border-b border-line px-3 py-3">טלפון</th>
                <th scope="col" className="border-b border-line px-3 py-3">שירות</th>
                <th scope="col" className="border-b border-line px-3 py-3">תאריך ושעה</th>
                <th scope="col" className="border-b border-line px-3 py-3">סטטוס</th>
              </tr>
            </thead>
            <tbody>
              {filteredBookings.map((booking) => {
                const service = services.find((item) => item.id === booking.serviceId);
                return (
                  <tr key={booking.id}>
                    <th scope="row" className="border-b border-line px-3 py-3 font-bold">{booking.customerName}</th>
                    <td className="ltr border-b border-line px-3 py-3 text-right">{booking.customerPhone}</td>
                    <td className="border-b border-line px-3 py-3">{service?.name ?? "שירות לא נמצא"}
                      {booking.staffName && <p className="font-bold text-primary">{booking.staffName}</p>}
                      {booking.price !== undefined && <span>{formatPrice(booking.price)}</span>}
                    </td>
                    <td className="border-b border-line px-3 py-3">
                      {booking.date} · <span className="ltr inline-block">{booking.startTime}</span>
                    </td>
                    <td className="border-b border-line px-3 py-3">
                      <select
                        aria-label={`סטטוס הזמנה של ${booking.customerName}, ${booking.date} בשעה ${booking.startTime}`}
                        value={booking.status}
                        onChange={(event) => change(booking, event.target.value as BookingStatus)}
                        className="focus-ring rounded-[8px] border border-line bg-white px-3 py-2 font-bold"
                      >
                        {Object.entries(bookingStatusLabels)
                          .filter(([value]) => value !== "pending" || booking.status === "pending")
                          .map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="אין הזמנות להצגה" text="אפשר לשנות את הסינון כדי לראות הזמנות נוספות." />
      )}
    </Panel>
  );
}

function ServicesTab({
  businessId,
  services,
  setServices,
  refreshSummary,
  notify,
  setError,
}: {
  businessId: string;
  services: Service[];
  setServices: (services: Service[]) => void;
  refreshSummary: () => Promise<void>;
  notify: (text: string) => void;
  setError: (text: string) => void;
}) {
  const serviceName = useRef<HTMLInputElement>(null);
  const [newService, setNewService] = useState(emptyService);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch("/api/admin/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newService, businessId, isActive: true }),
    });
    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      setError(data.error ?? "לא הצלחנו להוסיף שירות");
      return;
    }

    setNewService(emptyService);
    await refreshSummary();
    notify("השירות נוסף");
  }

  async function save(service: Service) {
    const response = await fetch(`/api/admin/services/${service.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(service),
    });
    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      setError(data.error ?? "לא הצלחנו לשמור שירות");
      return;
    }

    await refreshSummary();
    notify("השירות נשמר");
  }

  async function remove(serviceId: string, button: HTMLButtonElement) {
    const response = await fetch(`/api/admin/services/${serviceId}`, { method: "DELETE" });
    const data = (await response.json()) as { error?: string; deactivated?: boolean };

    if (!response.ok) {
      setError(data.error ?? "לא הצלחנו למחוק שירות");
      return;
    }

    await refreshSummary();
    // A deleted row loses its focused button. Never interrupt a user who moved on.
    if (!data.deactivated) requestAnimationFrame(() => {
      if (!button.isConnected && document.activeElement === document.body) serviceName.current?.focus();
    });
    notify(data.deactivated ? "יש הזמנות פעילות, לכן השירות כובה במקום להימחק" : "השירות נמחק");
  }

  return (
    <div className="grid gap-5">
      <Panel title="הוספת שירות" icon={Plus}>
        <form aria-label="הוספת שירות" onSubmit={add} className="grid gap-4 lg:grid-cols-[1fr_1fr_120px_140px_auto] lg:items-end">
          <Field label="שם שירות">
            <input
              ref={serviceName}
              required
              value={newService.name}
              onChange={(event) => setNewService((current) => ({ ...current, name: event.target.value }))}
              className="focus-ring rounded-[8px] border border-line px-3 py-3"
              placeholder="לדוגמה: תספורת גבר"
            />
          </Field>
          <Field label="תיאור">
            <input
              value={newService.description}
              onChange={(event) => setNewService((current) => ({ ...current, description: event.target.value }))}
              className="focus-ring rounded-[8px] border border-line px-3 py-3"
              placeholder="מה כולל השירות?"
            />
          </Field>
          <Field label="מחיר">
            <input
              type="number"
              min="0"
              value={newService.price}
              onChange={(event) => setNewService((current) => ({ ...current, price: Number(event.target.value) }))}
              className="focus-ring rounded-[8px] border border-line px-3 py-3"
            />
          </Field>
          <Field label="משך בדקות">
            <input
              type="number"
              min="15"
              step="5"
              value={newService.durationMinutes}
              onChange={(event) => setNewService((current) => ({ ...current, durationMinutes: Number(event.target.value) }))}
              className="focus-ring rounded-[8px] border border-line px-3 py-3"
            />
          </Field>
          <button className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-[8px] bg-primary px-4 py-3 font-extrabold text-white">
            <Plus size={18} aria-hidden="true" />
            הוסף
          </button>
        </form>
      </Panel>

      <Panel title="ניהול שירותים" icon={Settings}>
        {services.length ? (
          <div className="grid gap-3">
            {services.map((service) => (
              <div key={service.id} role="group" aria-label={`עריכת שירות ${service.name}`} className="rounded-[8px] border border-line bg-[#f4f7f5] p-4">
                <div className="grid gap-3 lg:grid-cols-[1fr_1fr_110px_120px_auto] lg:items-end">
                  <Field label="שם שירות">
                    <input
                      value={service.name}
                      onChange={(event) =>
                        setServices(services.map((item) => (item.id === service.id ? { ...item, name: event.target.value } : item)))
                      }
                      className="focus-ring rounded-[8px] border border-line bg-white px-3 py-3"
                    />
                  </Field>
                  <Field label="תיאור">
                    <input
                      value={service.description}
                      onChange={(event) =>
                        setServices(
                          services.map((item) => (item.id === service.id ? { ...item, description: event.target.value } : item)),
                        )
                      }
                      className="focus-ring rounded-[8px] border border-line bg-white px-3 py-3"
                    />
                  </Field>
                  <Field label="מחיר">
                    <input
                      type="number"
                      value={service.price}
                      onChange={(event) =>
                        setServices(services.map((item) => (item.id === service.id ? { ...item, price: Number(event.target.value) } : item)))
                      }
                      className="focus-ring rounded-[8px] border border-line bg-white px-3 py-3"
                    />
                  </Field>
                  <Field label="משך בדקות">
                    <input
                      type="number"
                      value={service.durationMinutes}
                      onChange={(event) =>
                        setServices(
                          services.map((item) => (item.id === service.id ? { ...item, durationMinutes: Number(event.target.value) } : item)),
                        )
                      }
                      className="focus-ring rounded-[8px] border border-line bg-white px-3 py-3"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-label={`שמור שירות ${service.name}`}
                      onClick={() => save(service)}
                      className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-[8px] bg-primary px-3 py-2 text-sm font-extrabold text-white"
                    >
                      <Save size={16} aria-hidden="true" />
                      שמור
                    </button>
                    <button
                      type="button"
                      aria-label={`${service.isActive ? "כבה" : "הפעל"} שירות ${service.name}`}
                      onClick={() => save({ ...service, isActive: !service.isActive })}
                      className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-[8px] border border-line bg-white px-3 py-2 text-sm font-extrabold"
                    >
                      <ToggleLeft size={16} aria-hidden="true" />
                      {service.isActive ? "כבה" : "הפעל"}
                    </button>
                    <button
                      type="button"
                      aria-label={`מחק שירות ${service.name}`}
                      onClick={(event) => remove(service.id, event.currentTarget)}
                      className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-[8px] border border-red-100 bg-white px-3 py-2 text-sm font-extrabold text-red-700"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      מחק
                    </button>
                  </div>
                </div>
                <p className="mt-3 text-sm font-bold text-muted">
                  {formatPrice(service.price)} · {formatDuration(service.durationMinutes)} · {service.isActive ? "פעיל" : "כבוי"}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="אין שירותים" text="הוסיפו שירות ראשון כדי שלקוחות יוכלו להזמין." />
        )}
      </Panel>
    </div>
  );
}

function AvailabilityTab({
  businessId,
  rules,
  setRules,
  refreshSummary,
  notify,
  setError,
}: {
  businessId: string;
  rules: AvailabilityRule[];
  setRules: (rules: AvailabilityRule[]) => void;
  refreshSummary: () => Promise<void>;
  notify: (text: string) => void;
  setError: (text: string) => void;
}) {
  const normalizedRules = useMemo(
    () =>
      dayNames.map((_, dayOfWeek) => {
        const existing = rules.find((rule) => rule.dayOfWeek === dayOfWeek);
        return (
          existing ?? {
            id: `draft_${dayOfWeek}`,
            businessId,
            dayOfWeek,
            startTime: "09:00",
            endTime: "17:00",
            isActive: false,
          }
        );
      }),
    [businessId, rules],
  );

  async function save() {
    const response = await fetch("/api/admin/availability", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId, rules: normalizedRules }),
    });
    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      setError(data.error ?? "לא הצלחנו לשמור זמינות");
      return;
    }

    await refreshSummary();
    notify("הזמינות נשמרה");
  }

  function updateRule(dayOfWeek: number, patch: Partial<AvailabilityRule>) {
    setRules(normalizedRules.map((rule) => (rule.dayOfWeek === dayOfWeek ? { ...rule, ...patch } : rule)));
  }

  return (
    <Panel title="ניהול זמינות" icon={CalendarDays}>
      <p className="mb-5 leading-7 text-muted">
        בחרו ימי עבודה ושעות עבודה. השעות חלות על עובדים ללא שעות אישיות. כל עובד מקבל תור אחד בכל פעם.
      </p>
      <div className="grid gap-3">
        {normalizedRules.map((rule) => (
          <div key={rule.dayOfWeek} className="grid gap-3 rounded-[8px] border border-line bg-[#f4f7f5] p-4 sm:grid-cols-[130px_1fr_1fr] sm:items-center">
            <label className="flex items-center gap-3 font-extrabold">
              <input
                type="checkbox"
                checked={rule.isActive}
                onChange={(event) => updateRule(rule.dayOfWeek, { isActive: event.target.checked })}
                className="focus-ring size-5 accent-[var(--primary)]"
              />
              יום {dayNames[rule.dayOfWeek]}
            </label>
            <Field label="שעת התחלה">
              <input
                type="time"
                dir="ltr"
                aria-label={`שעת התחלה ביום ${dayNames[rule.dayOfWeek]}`}
                value={rule.startTime}
                onChange={(event) => updateRule(rule.dayOfWeek, { startTime: event.target.value })}
                className="focus-ring ltr rounded-[8px] border border-line bg-white px-3 py-3 text-right"
              />
            </Field>
            <Field label="שעת סיום">
              <input
                type="time"
                dir="ltr"
                aria-label={`שעת סיום ביום ${dayNames[rule.dayOfWeek]}`}
                value={rule.endTime}
                onChange={(event) => updateRule(rule.dayOfWeek, { endTime: event.target.value })}
                className="focus-ring ltr rounded-[8px] border border-line bg-white px-3 py-3 text-right"
              />
            </Field>
          </div>
        ))}
      </div>
      <button onClick={save} className="focus-ring mt-5 inline-flex min-h-12 items-center gap-2 rounded-[8px] bg-primary px-5 py-3 font-extrabold text-white">
        <Save size={18} aria-hidden="true" />
        שמור זמינות
      </button>
    </Panel>
  );
}

function ProfileTab({
  business,
  setBusiness,
  bookingLink,
  notify,
  setError,
}: {
  business: Business;
  setBusiness: (business: Business) => void;
  bookingLink: string;
  notify: (text: string) => void;
  setError: (text: string) => void;
}) {
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch("/api/admin/business", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...business, businessId: business.id }),
    });
    const data = (await response.json()) as { business?: Business; error?: string };

    if (!response.ok || !data.business) {
      setError(data.error ?? "לא הצלחנו לשמור את פרטי העסק");
      return;
    }

    setBusiness(data.business);
    notify("פרטי העסק נשמרו");
  }

  return (
    <div className="grid gap-5">
      <Panel title="הגדרות פרופיל עסק" icon={Settings}>
        <form aria-label="הגדרות פרופיל עסק" onSubmit={save} className="grid gap-4">
          <div className="rounded-[8px] border border-line bg-[#f4f7f5] p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="icon-tile size-16 bg-white">
                  <BusinessIcon value={business.businessIcon} className="size-8" />
                </span>
                <div>
                  <p className="font-extrabold">אייקון העסק</p>
                  <p className="text-sm text-muted">האייקון מופיע בראש דף ההזמנות של העסק.</p>
                </div>
              </div>
              <div role="group" aria-label="אייקון העסק" className="flex flex-wrap gap-2">
                {businessIconOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setBusiness({ ...business, businessIcon: option.value })}
                    className={`focus-ring grid size-10 place-items-center rounded-[8px] border ${
                      business.businessIcon === option.value ? "border-primary bg-[#e8f3ef] text-primary" : "border-line bg-white text-muted"
                    }`}
                    aria-pressed={business.businessIcon === option.value}
                    aria-label={`בחירת אייקון ${option.label}`}
                  >
                    <BusinessIcon value={option.value} className="size-5" />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="שם העסק">
              <input
                value={business.name}
                onChange={(event) => setBusiness({ ...business, name: event.target.value })}
                className="focus-ring rounded-[8px] border border-line px-3 py-3"
              />
            </Field>
            <Field label="טלפון">
              <input
                dir="ltr"
                type="tel"
                value={business.phone}
                onChange={(event) => setBusiness({ ...business, phone: event.target.value })}
                className="focus-ring ltr rounded-[8px] border border-line px-3 py-3 text-right"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="לינק עמוד ההזמנות">
              <input
                dir="ltr"
                value={business.slug}
                onChange={(event) => setBusiness({ ...business, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
                className="focus-ring ltr rounded-[8px] border border-line px-3 py-3 text-right"
                placeholder="barber-demo"
              />
            </Field>
            <Field label="סוג העסק">
              <select
                value={business.category}
                onChange={(event) => setBusiness({ ...business, category: event.target.value as Business["category"] })}
                className="focus-ring rounded-[8px] border border-line bg-white px-3 py-3"
              >
                {categoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="וואטסאפ">
              <input
                dir="ltr"
                type="tel"
                value={business.whatsapp}
                onChange={(event) => setBusiness({ ...business, whatsapp: event.target.value })}
                className="focus-ring ltr rounded-[8px] border border-line px-3 py-3 text-right"
              />
            </Field>
            <Field label="צבע עמוד ההזמנות">
              <select
                value={business.coverTone}
                onChange={(event) => setBusiness({ ...business, coverTone: event.target.value as Business["coverTone"] })}
                className="focus-ring rounded-[8px] border border-line bg-white px-3 py-3"
              >
                {toneOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="תיאור קצר">
            <input
              value={business.shortDescription}
              onChange={(event) => setBusiness({ ...business, shortDescription: event.target.value })}
              className="focus-ring rounded-[8px] border border-line px-3 py-3"
            />
          </Field>
          <Field label="תיאור מלא">
            <textarea
              value={business.description}
              onChange={(event) => setBusiness({ ...business, description: event.target.value })}
              className="focus-ring min-h-28 rounded-[8px] border border-line px-3 py-3"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="כותרת קאבר">
              <input
                value={business.coverTitle}
                onChange={(event) => setBusiness({ ...business, coverTitle: event.target.value })}
                className="focus-ring rounded-[8px] border border-line px-3 py-3"
              />
            </Field>
            <Field label="תת כותרת קאבר">
              <input
                value={business.coverSubtitle}
                onChange={(event) => setBusiness({ ...business, coverSubtitle: event.target.value })}
                className="focus-ring rounded-[8px] border border-line px-3 py-3"
              />
            </Field>
          </div>
          <Field label="כתובת">
            <input
              value={business.address}
              onChange={(event) => setBusiness({ ...business, address: event.target.value })}
              className="focus-ring rounded-[8px] border border-line px-3 py-3"
            />
          </Field>
          <button className="focus-ring inline-flex min-h-12 w-fit items-center gap-2 rounded-[8px] bg-primary px-5 py-3 font-extrabold text-white">
            <Save size={18} aria-hidden="true" />
            שמור פרופיל
          </button>
        </form>
      </Panel>

      <Panel title="לינק ההזמנות שלך" icon={LinkIcon}>
        <div className="flex flex-col gap-3 rounded-[8px] border border-line bg-[#f4f7f5] p-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="ltr break-all text-right font-bold">{bookingLink}</span>
          <CopyButton value={bookingLink} />
        </div>
      </Panel>
    </div>
  );
}

function BookingList({ bookings, services, compact = false }: { bookings: Booking[]; services: Service[]; compact?: boolean }) {
  return (
    <div className="grid gap-3">
      {bookings.map((booking) => {
        const service = services.find((item) => item.id === booking.serviceId);
        return (
          <div key={booking.id} className="rounded-[8px] border border-line bg-[#f4f7f5] p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-extrabold">{booking.customerName}</p>
                <p className="mt-1 text-sm text-muted">
                  {service?.name ?? "שירות לא נמצא"} {booking.staffName && "· " + booking.staffName} · <span className="ltr inline-block">{booking.startTime}</span>
                </p>
              </div>
              <span className="w-fit rounded-full bg-[#e8f3ef] px-3 py-1 text-xs font-extrabold text-primary">
                {bookingStatusLabels[booking.status]}
              </span>
            </div>
            {!compact && booking.notes ? <p className="mt-3 text-sm leading-6 text-muted">{booking.notes}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

function LaunchPriceNotice() {
  return (
    <section className="quiet-card rounded-[8px] bg-[#102f34] p-5 text-white">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-11 place-items-center rounded-[8px] bg-white/12 text-[#d7a44a]">
            <BadgeDollarSign size={22} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#d7a44a]">{launchPlan.badge}</p>
            <h2 className="mt-1 text-2xl font-extrabold">
              {launchPlan.name} ב-{launchPlan.priceLabel} {launchPlan.periodLabel} · {launchPlan.staffLabel}
            </h2>
            <p className="mt-1 text-white/75">{launchPlan.lockMessage}</p>
          </div>
        </div>
        <Link
          href="/#demo-form"
          className="focus-ring inline-flex min-h-11 items-center justify-center rounded-[8px] bg-white px-4 py-2 text-sm font-bold text-foreground"
        >
          שמור מחיר השקה
        </Link>
      </div>
    </section>
  );
}

function Panel({ title, icon: Icon, children }: { title: string; icon: typeof LayoutDashboard; children: React.ReactNode }) {
  return (
    <section className="soft-card min-w-0 rounded-[8px] p-5">
      <div className="mb-5 flex items-center gap-2">
        <Icon size={20} className="text-primary" aria-hidden="true" />
        <h2 className="text-xl font-extrabold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-bold text-foreground [&>input]:min-w-0 [&>select]:min-w-0 [&>textarea]:min-w-0">
      {label}
      {children}
    </label>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[8px] border border-dashed border-line bg-white p-6 text-center">
      <div className="mx-auto grid size-11 place-items-center rounded-full bg-[#e8f3ef] text-primary">
        <Check size={20} aria-hidden="true" />
      </div>
      <p className="mt-3 text-lg font-extrabold">{title}</p>
      <p className="mt-1 text-muted">{text}</p>
    </div>
  );
}
