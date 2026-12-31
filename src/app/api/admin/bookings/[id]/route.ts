import { NextResponse } from "next/server";
import { assertAdmin, jsonError } from "@/lib/responses";
import { ReactivationWarning, updateBookingStatus } from "@/lib/store";
import { bookingStatusSchema } from "@/lib/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertAdmin(request);
    const { id } = await context.params;
    const payload = bookingStatusSchema.parse(await request.json());
    const booking = await updateBookingStatus(id, payload.status, payload.confirmation);

    return NextResponse.json({ booking });
  } catch (error) {
    if (error instanceof ReactivationWarning) {
      return NextResponse.json({ error: error.message, confirmation: error.confirmation }, { status: 409 });
    }
    return jsonError(error, 400);
  }
}
