import { NextResponse } from "next/server";
import { z } from "zod";
import { incomeCsv, incomeReport, localMinute, PaymentError, recordPayment } from "@/lib/income";
import { assertAdmin } from "@/lib/responses";
import { readStore, updateStore } from "@/lib/store";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

function authorize(request: Request) {
  // The development sample dashboard may run without any login. Never expose finance there.
  if (!process.env.CLIENT_CONFIG) return fail("הדוח זמין בהתקנת עסק בלבד", 404);
  if (request.method !== "GET" && !process.env.SITE_HOST) return fail("מקור הבקשה לא הוגדר", 403);
  try {
    assertAdmin(request);
  } catch {
    return fail("אין הרשאה לפעולה", 403);
  }
}

const query = z.strictObject({
  businessId: z.literal("client"),
  period: z.string().regex(/^[1-9]\d{3}(-(0[1-9]|1[0-2]))?$/).optional(),
  staffId: z.string().regex(/^(~|[a-zA-Z0-9_-]{1,80})$/).optional(),
  format: z.enum(["csv", "months"]).optional(),
});

export async function GET(request: Request) {
  const denial = authorize(request);
  if (denial) return denial;
  const params = new URL(request.url).searchParams;
  const parsed = query.safeParse(Object.fromEntries(params));
  if (!parsed.success || params.size !== Object.keys(parsed.data).length) return fail("בחירת הדוח אינה תקינה", 400);
  const now = new Date();
  const { businessId, period = localMinute(now).slice(0, 7), staffId, format } = parsed.data;
  const store = await readStore();
  if (store.businesses.length !== 1) return fail("העסק לא נמצא", 404);
  const report = incomeReport(store, businessId, period, staffId, now);
  if (!report) return fail("העסק או העובד לא נמצאו", 404);
  if (!format) return NextResponse.json(report, { headers });
  const monthly = format === "months";
  const label = monthly ? period.slice(0, 4) + "-months" : period;
  return new Response(incomeCsv(report, monthly), { headers: {
    ...headers, "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="bookeasy-income-' + label + '.csv"',
  } });
}

const base = {
  businessId: z.literal("client"),
  bookingId: z.string().min(1).max(150),
  revision: z.number().int().nonnegative(),
  bookingUpdatedAt: z.string().min(1).max(60),
  reason: z.string().trim().min(1).max(200).optional(),
};
const localDate = z.iso.date().refine(date => date >= "1000-01-01");
const change = z.discriminatedUnion("action", [
  z.strictObject({ ...base, action: z.literal("paid"), agorot: z.number().int().min(0).max(1000000),
    paidOn: localDate }),
  z.strictObject({ ...base, action: z.literal("void") }),
  z.strictObject({ ...base, action: z.literal("completeOnly") }),
  z.strictObject({ ...base, action: z.literal("completePaid"), agorot: z.number().int().positive().max(1000000).optional() }),
  z.strictObject({ ...base, action: z.literal("cancel"), disposition: z.enum(["keep", "refund"]).optional(), refundedOn: localDate.optional() }),
  z.strictObject({ ...base, action: z.literal("refund"), refundedOn: localDate }),
  z.strictObject({ ...base, action: z.literal("reverseRefund") }),
]);

export async function POST(request: Request) {
  const denial = authorize(request);
  if (denial) return denial;
  const input = change.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("בדקו את פרטי התשלום והתאריך", 400);
  try {
    await updateStore(store => recordPayment(store, input.data));
    return NextResponse.json({ saved: true }, { headers });
  } catch (error) {
    return error instanceof PaymentError
      ? fail(error.message, 409)
      : fail("לא ניתן לשמור את התשלום. רעננו את הדוח", 500);
  }
}
