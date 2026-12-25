import { NextResponse } from "next/server";
import { bookingSchema } from "@/lib/validation";
import { createBooking } from "@/lib/store";
import { jsonError } from "@/lib/responses";

const attempts = new Map<string, { count: number; expires: number }>();

function limited(request: Request) {
  const key = request.headers.get("x-client-ip") || "local";
  const now = Date.now();
  for (const [ip, entry] of attempts) {
    if (entry.expires <= now) attempts.delete(ip);
  }
  const entry = attempts.get(key) ?? { count: 0, expires: now + 600000 };
  attempts.set(key, entry);
  return ++entry.count > 12;
}

export async function POST(request: Request) {
  if (process.env.CLIENT_CONFIG && limited(request)) {
    return NextResponse.json({ error: "בוצעו ניסיונות רבים. נסו שוב בעוד מספר דקות." }, { status: 429 });
  }
  try {
    const payload = bookingSchema.parse(await request.json());
    const booking = await createBooking({
      ...payload,
      notes: payload.notes || "",
    });

    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    return jsonError(error, 400);
  }
}
