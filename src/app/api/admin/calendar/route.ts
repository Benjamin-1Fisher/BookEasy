import { NextResponse } from "next/server";
import { z } from "zod";
import { getCalendarDay } from "@/lib/calendar";
import { todayKey } from "@/lib/format";
import { assertAdmin } from "@/lib/responses";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    assertAdmin(request);
  } catch {
    return NextResponse.json({ error: "נדרשת כניסה" }, { status: 401, headers });
  }

  const query = new URL(request.url).searchParams;
  const businessId = query.get("businessId");
  const date = query.get("date") ?? todayKey();
  if (!businessId || !z.iso.date().safeParse(date).success || date < "0001-01-01") {
    return NextResponse.json({ error: "בדקו את העסק והתאריך" }, { status: 400, headers });
  }
  // Each deployed installation has a single owner and a single business.
  const day = process.env.CLIENT_CONFIG && businessId !== "client" ? null : await getCalendarDay(businessId, date);
  if (!day) return NextResponse.json({ error: "העסק לא נמצא" }, { status: 404, headers });
  return NextResponse.json(day, { headers });
}
