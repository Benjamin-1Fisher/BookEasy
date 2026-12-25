import { NextResponse } from "next/server";
import { assertAdmin, jsonError } from "@/lib/responses";
import { saveStaff } from "@/lib/store";
import { staffUpdateSchema } from "@/lib/validation";

export async function PUT(request: Request) {
  try {
    assertAdmin(request);
    const { businessId, staff, revision } = staffUpdateSchema.parse(await request.json());
    const business = await saveStaff(businessId, staff, revision);
    return NextResponse.json({ business });
  } catch (error) {
    return jsonError(error, 400);
  }
}
