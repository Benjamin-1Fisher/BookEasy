"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, CheckCircle2, Clock3, MessageSquareText, UserRound } from "lucide-react";
import { validBookingName, validBookingPhone, nameHint, phoneHint } from "@/lib/booking-contact";
import { todayKey, formatDate, formatDuration, formatPrice } from "@/lib/format";
import { providers, serviceFor, serviceQuote } from "@/lib/staff";
import type { Booking, Business, Service, Slot } from "@/lib/types";

type BookingFlowProps = {
  business: Business;
  services: Service[];
};

type BookingForm = {
  customerName: string;
  customerPhone: string;
  notes: string;
};

const initialForm: BookingForm = {
  customerName: "",
  customerPhone: "",
  notes: "",
};


export function BookingFlow({ business, services }: BookingFlowProps) {
  const activeServices = useMemo(() => services.filter((service) => service.isActive), [services]);
  const [selectedServiceId, setSelectedServiceId] = useState(activeServices[0]?.id ?? "");
  const [date, setDate] = useState(todayKey());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState(initialForm);
  const [loadingSlots, setLoadingSlots] = useState(Boolean(selectedServiceId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [invalidField, setInvalidField] = useState("");
  const [slotError, setSlotError] = useState("");
  const [ready, setReady] = useState(false);
  const moveFocus = useRef(false);
  const serviceHeading = useRef<HTMLHeadingElement>(null);
  const details = useRef<HTMLFormElement>(null);
  const [booking, setBooking] = useState<Booking | null>(null);

  const [chosenId, setChosenId] = useState("");
  const base = activeServices.find((service) => service.id === selectedServiceId) ?? activeServices[0];
  const choices = base ? providers(business, base) : [];
  const member = choices.length === 1 ? choices[0] : choices.find(item => item.id === chosenId);
  const staffId = member?.id;
  const needsChoice = choices.length > 1 && !staffId;
  const selectedService = base && serviceFor(base, member);
  const step = !ready ? 1 : booking || selectedSlot ? 4 : needsChoice ? 2 : 3;
  const availableCount = slots.filter((slot) => slot.available).length;

  useEffect(() => {
    if (error && invalidField) details.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error, invalidField]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    if (ready) serviceHeading.current?.focus();
    else details.current?.querySelector("input")?.focus();
  }, [ready]);

  function validateContact() {
    const field = !validBookingName(form.customerName) ? "customerName"
      : !validBookingPhone(form.customerPhone) ? "customerPhone" : "";
    setInvalidField(field);
    setError(field === "customerName" ? nameHint : field ? phoneHint : "");
    if (field) {
      setReady(false);
      details.current?.querySelector<HTMLInputElement>(field === "customerName" ? "input" : "input[type=tel]")?.focus();
    }
    return !field;
  }

  function continueBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateContact()) return;
    moveFocus.current = true;
    setLoadingSlots(true);
    setSlotError("");
    setReady(true);
  }

  function feedback(name: keyof BookingForm) {
    const invalid = Boolean(error && invalidField === name);
    return {
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? "booking-error" : undefined,
      onInput: () => { if (invalid) setError(""); },
    };
  }

  useEffect(() => {
    if (!ready || !selectedServiceId || !date || needsChoice) {
      return;
    }

    let ignore = false;
    const query = new URLSearchParams({ serviceId: selectedServiceId, date });
    if (staffId) query.set("staffId", staffId);
    fetch(`/api/businesses/${business.id}/slots?${query}`)
      .then((response) => response.json())
      .then((data: { slots?: Slot[]; error?: string }) => {
        if (ignore) {
          return;
        }

        if (data.error) {
          setSlotError(data.error);
          setSlots([]);
          return;
        }

        setSlots(data.slots ?? []);
        setSelectedSlot(previous => previous && data.slots?.some(slot =>
          slot.available && slot.startTime === previous.startTime && slot.date === previous.date
        ) ? previous : null);
      })
      .catch(() => {
        if (!ignore) {
          setSlotError("לא הצלחנו לטעון שעות פנויות כרגע");
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoadingSlots(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [business.id, selectedServiceId, date, staffId, needsChoice, ready]);

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!ready || submitting || booking || !validateContact()) return;
    if (!selectedService || !selectedSlot || needsChoice || loadingSlots || slotError) {
      setError("צריך לבחור שירות ושעה כדי להמשיך");
      return;
    }

    setSubmitting(true);
    setError("");
    setInvalidField("");

    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessId: business.id,
        serviceId: selectedService.id,
        staffId,
        quotedPrice: selectedService.price,
        quotedDuration: selectedService.durationMinutes,
        date: selectedSlot.date,
        startTime: selectedSlot.startTime,
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        notes: form.notes,
      }),
    }).catch(() => null);
    if (!response) {
      setSubmitting(false);
      setError("החיבור נקטע. כדאי לבדוק עם העסק אם התור נקבע.");
      return;
    }

    const data = (await response.json().catch(() => ({}))) as {
      booking?: Booking;
      error?: string;
      issues?: { path: string[] }[];
    };
    setSubmitting(false);

    if (!response.ok || !data.booking) {
      const field = data.issues?.[0]?.path[0] ?? "";
      if (field === "customerName" || field === "customerPhone") setReady(false);
      setInvalidField(field);
      setError(data.error ?? "לא הצלחנו לשמור את ההזמנה. נסה שוב בעוד רגע");
      return;
    }

    setBooking(data.booking);
  }

  if (!selectedService) {
    return (
      <div id="booking" tabIndex={-1} className="focus-ring rounded-[8px] border border-line bg-white p-6 text-center">
        <p className="text-lg font-extrabold">אין שירותים פעילים כרגע</p>
        <p className="mt-2 text-muted">כדאי ליצור קשר עם העסק כדי לבדוק זמינות.</p>
      </div>
    );
  }

  return (
    <section className="focus-ring grid gap-6 lg:grid-cols-[0.95fr_1.05fr]" id="booking" tabIndex={-1} aria-labelledby="booking-title">
      <aside className="soft-card h-fit rounded-[8px] p-5" aria-label="שלבי ההזמנה">
        <p className="text-sm font-bold text-primary">שלב {step} מתוך 4</p>
        <h2 id="booking-title" className="mt-2 text-2xl font-extrabold">בחירת תור</h2>
        <div aria-hidden="true" className="mt-4 h-2 overflow-hidden rounded-full bg-[#e8f3ef]">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(step / 4) * 100}%` }} />
        </div>
        <ol className="mt-5 hidden gap-2 lg:grid">
          {[
            ["1", "פרטים אישיים", ready],
            ["2", choices.length > 1 ? "בחירת שירות ועובד" : "בחירת שירות", ready && !needsChoice],
            ["3", "בחירת תאריך ושעה", Boolean(selectedSlot)],
            ["4", "אישור התור", Boolean(booking)],
          ].map(([number, label, done]) => (
            <li key={String(label)} aria-current={Number(number) === step ? "step" : undefined} className="flex items-center gap-3 rounded-[8px] bg-[#f4f7f5] p-3">
              <span
                aria-hidden="true"
                className={`grid size-8 place-items-center rounded-full text-sm font-extrabold ${
                  done ? "bg-primary text-white" : "bg-white text-muted"
                }`}
              >
                {done ? <Check size={16} aria-hidden="true" /> : number}
              </span>
              <span className="font-bold">{label}</span>
              {done && <span className="sr-only">הושלם</span>}
            </li>
          ))}
        </ol>
      </aside>

      <div className="grid gap-5">
        {booking ? (
          <Confirmation business={business} service={selectedService} booking={booking} />
        ) : !ready ? (
            <form ref={details} noValidate onSubmit={continueBooking} aria-labelledby="booking-details" className="soft-card rounded-[8px] p-5">
              <div className="flex items-center gap-2">
                <UserRound size={20} className="text-primary" aria-hidden="true" />
                <h2 id="booking-details" className="text-xl font-extrabold">1. פרטים אישיים</h2>
              </div>
              <p className="mt-2 text-muted">כדי לבחור שירות ומועד צריך למלא שם ומספר טלפון. הפרטים יישלחו לעסק רק באישור הסופי.</p>
              <div className="mt-4 grid gap-4">
                <label className="grid gap-2 text-sm font-bold">
                  שם מלא
                  <input
                    required
                    autoComplete="name" maxLength={80}
                    {...feedback("customerName")}
                    value={form.customerName}
                    onChange={(event) => setForm((current) => ({ ...current, customerName: event.target.value }))}
                    className="focus-ring rounded-[8px] border border-line bg-white px-4 py-3 text-base"
                    placeholder="איך נקרא לך?"
                  />
                </label>
                <label className="grid gap-2 text-sm font-bold">
                  מספר טלפון
                  <input
                    required
                    type="tel"
                    autoComplete="tel" maxLength={24}
                    {...feedback("customerPhone")}
                    dir="ltr"
                    value={form.customerPhone}
                    onChange={(event) => setForm((current) => ({ ...current, customerPhone: event.target.value }))}
                    className="focus-ring ltr rounded-[8px] border border-line bg-white px-4 py-3 text-right text-base"
                    placeholder="050-0000000"
                  />
                </label>
              </div>
              {error && <p id="booking-error" role="alert" className="mt-3 font-bold text-red-800">{error}</p>}
              <button type="submit" className="focus-ring mt-5 min-h-12 w-full rounded-[8px] bg-primary px-5 py-3 font-extrabold text-white">
                המשך לבחירת שירות
              </button>
            </form>
        ) : (
          <fieldset className="grid min-w-0 gap-5" disabled={submitting} aria-labelledby="booking-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all">{form.customerName} · <bdi dir="ltr">{form.customerPhone}</bdi></span>
              <button type="button" className="focus-ring min-h-11 font-bold text-primary underline" onClick={() => {
                moveFocus.current = true;
                setError("");
                setReady(false);
              }}>עריכת פרטים</button>
            </div>
            <section className="soft-card rounded-[8px] p-5">
              <div className="flex items-center gap-2">
                <MessageSquareText size={20} className="text-primary" aria-hidden="true" />
                <h2 id="booking-service" tabIndex={-1} ref={serviceHeading} className="text-xl font-extrabold">2. בוחרים שירות</h2>
              </div>
              <div role="group" aria-labelledby="booking-service" className="mt-4 grid gap-3">
                {activeServices.map((service) => {
                const quote = serviceQuote(business, service);
                return (
                  <button
                    key={service.id}
                    type="button"
                    aria-pressed={selectedServiceId === service.id}
                    onClick={() => {
                      if (selectedServiceId === service.id) return;
                      setChosenId("");
                      setSelectedSlot(null);
                      setError("");
                      setSlotError("");
                      setLoadingSlots(true);
                      setSelectedServiceId(service.id);
                    }}
                    className={`focus-ring rounded-[8px] border p-4 text-right transition ${
                      selectedServiceId === service.id
                        ? "border-primary bg-[#e8f3ef] shadow-sm"
                        : "border-line bg-white hover:border-primary hover:bg-[#f8fbf9]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-lg font-extrabold">{service.name}</p>
                        <p className="mt-1 leading-7 text-muted">{service.description}</p>
                      </div>
                      <div className="text-left">
                        <p className="font-extrabold text-primary">{quote.variable && "החל מ־"}{formatPrice(quote.price)}</p>
                        <p className="mt-1 text-sm font-bold text-muted">{quote.variable ? "לפי נותן השירות" : formatDuration(quote.durationMinutes)}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
              </div>
              {choices.length > 1 && (
                <fieldset className="mt-5 grid gap-2">
                  <legend className="mb-2 text-lg font-extrabold">אצל מי תרצו לקבוע?</legend>
                  {choices.map(person => {
                    const offer = serviceFor(base, person);
                    return (
                      <label key={person.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 has-checked:border-primary has-checked:bg-[#e8f3ef]">
                        <input type="radio" name="provider" className="focus-ring" checked={staffId === person.id}
                          onChange={() => {
                            setChosenId(person.id);
                            setSelectedSlot(null);
                            setSlots([]);
                            setLoadingSlots(true);
                            setError("");
                            setSlotError("");
                          }} />
                        <strong>{person.name}</strong>
                        <span className="ms-auto text-sm">{formatDuration(offer.durationMinutes)} · {formatPrice(offer.price)}</span>
                      </label>
                    );
                  })}
                </fieldset>
              )}
              {choices.length === 1 && <p className="mt-3 font-bold">נותן השירות · {member?.name}</p>}
            </section>
            {!needsChoice && <>

            <section className="soft-card rounded-[8px] p-5">
              <div className="flex items-center gap-2">
                <CalendarDays size={20} className="text-primary" aria-hidden="true" />
                <h2 className="text-xl font-extrabold">3. בוחרים תאריך ושעה</h2>
              </div>
              <label className="mt-4 grid max-w-xs gap-2 text-sm font-bold">
                תאריך
                <input
                  type="date"
                  aria-describedby={slotError ? "slot-error" : "slot-heading"}
                  min={todayKey()}
                  max={new Date(Date.parse(todayKey()) + 90 * 86400000).toISOString().slice(0, 10)}
                  dir="ltr"
                  value={date}
                  onChange={(event) => {
                    setSelectedSlot(null);
                    setError("");
                    setSlotError("");
                    setLoadingSlots(true);
                    setDate(event.target.value);
                  }}
                  className="focus-ring ltr rounded-[8px] border border-line bg-white px-4 py-3 text-right text-base"
                />
              </label>

              <div className="mt-4">
                <p id="slot-heading" className="mb-3 flex items-center gap-2 text-sm font-bold text-muted">
                  <Clock3 size={16} aria-hidden="true" />
                  {date ? "שעות פנויות עבור " + formatDate(date) : "בחרו תאריך"}
                </p>
                <p className="sr-only" role="status">
                  {!date || slotError ? "" : loadingSlots ? "בודקים זמינות…" :
                    `${formatDate(date)}. מספר השעות הפנויות לבחירה הוא ${availableCount}.`}
                </p>
                {slotError ? (
                  <p id="slot-error" role="alert" className="text-sm font-bold text-red-700">{slotError}</p>
                ) : !date ? null : loadingSlots ? (
                  <div aria-hidden="true" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {Array.from({ length: 8 }).map((_, index) => (
                      <span key={index} className="h-11 animate-pulse rounded-[8px] bg-[#eef1ee]" />
                    ))}
                  </div>
                ) : slots.length ? (
                  <div role="group" aria-labelledby="slot-heading" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => (
                      <button
                        key={`${slot.date}-${slot.startTime}`}
                        type="button"
                        disabled={!slot.available}
                        aria-pressed={selectedSlot?.startTime === slot.startTime}
                        onClick={() => setSelectedSlot(slot)}
                        className={`focus-ring ltr min-h-11 rounded-[8px] border px-3 py-2 text-center font-extrabold transition ${
                          selectedSlot?.startTime === slot.startTime
                            ? "border-primary bg-primary text-white"
                            : slot.available
                              ? "border-line bg-white text-foreground hover:border-primary"
                              : "border-line bg-[#f3f1eb] text-muted line-through opacity-60"
                        }`}
                      >
                        {slot.startTime}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-[8px] border border-dashed border-line bg-white p-5 text-center text-muted">
                    אין שעות פנויות בתאריך הזה. כדאי לבחור תאריך אחר.
                  </div>
                )}
              </div>
            </section>

            <form ref={details} onSubmit={submitBooking} aria-labelledby="booking-review" className="soft-card rounded-[8px] p-5">
              <h2 id="booking-review" className="text-xl font-extrabold">4. סיכום ואישור</h2>
              <label className="mt-4 grid gap-2 text-sm font-bold">
                הערות אופציונליות
                <textarea
                  {...feedback("notes")}
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  className="focus-ring min-h-24 rounded-[8px] border border-line bg-white px-4 py-3 text-base"
                  placeholder="משהו שחשוב לדעת לפני שמגיעים?"
                />
              </label>

              <div role="status" aria-atomic="true" id="booking-summary">
              {selectedSlot ? (
                <div className="mt-4 rounded-[8px] bg-[#e8f3ef] p-4 text-sm font-bold text-primary">
                  {selectedService.name} {member && "· " + member.name} · {formatPrice(selectedService.price)} · {formatDuration(selectedService.durationMinutes)} · {formatDate(selectedSlot.date)}, בשעה{" "}
                  <span className="ltr inline-block">{selectedSlot.startTime}</span>
                </div>
              ) : null}
              </div>

              {error ? <p id="booking-error" role="alert" className="mt-4 rounded-[8px] bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p> : null}
              <span role="status" className="sr-only">{submitting ? "קובע תור..." : ""}</span>

              <p id="booking-privacy" className="my-3 text-sm text-muted">השם, הטלפון וההערות יישמרו אצל {business.name} לצורך תיאום התור. אין להזין מידע רגיש.</p>
              <button
                type="submit"
                aria-describedby="booking-summary booking-privacy"
                disabled={!selectedSlot || submitting || loadingSlots || Boolean(slotError)}
                className="focus-ring mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[8px] bg-primary px-5 py-3 font-extrabold text-white transition hover:bg-primary-strong disabled:opacity-60 sm:w-auto"
              >
                {submitting ? "קובע תור..." : "קביעת תור"}
                <CheckCircle2 size={18} aria-hidden="true" />
              </button>
            </form>
            </>}
          </fieldset>
        )}
      </div>
    </section>
  );
}

function Confirmation({ business, service, booking }: { business: Business; service: Service; booking: Booking }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <section className="soft-card rounded-[8px] p-6 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#e8f3ef] text-primary">
        <CheckCircle2 size={28} aria-hidden="true" />
      </div>
      <h2 ref={heading} tabIndex={-1} className="focus-ring mt-5 text-3xl font-extrabold">התור נקבע בהצלחה</h2>
      <p className="mx-auto mt-3 max-w-lg leading-8 text-muted">
        לשינויים ולבירורים אפשר להתקשר ל־{business.phone}.
      </p>
      <div className="mx-auto mt-6 grid max-w-lg gap-3 rounded-[8px] border border-line bg-white p-5 text-right">
        <p>
          <span className="font-extrabold">עסק:</span> {business.name}
        </p>
        <p>
          <span className="font-extrabold">שירות:</span> {service.name} · {formatPrice(booking.price ?? service.price)}
        </p>
        {booking.staffName && <p><strong>נותן השירות · </strong>{booking.staffName}</p>}
        <p>
          <span className="font-extrabold">מועד:</span> {formatDate(booking.date)}, שעה{" "}
          <span className="ltr inline-block">{booking.startTime}</span>
        </p>
        <p>
          <span className="font-extrabold">שם:</span> {booking.customerName}
        </p>
      </div>
    </section>
  );
}
