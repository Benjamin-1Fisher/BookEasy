import { ownerAllowed } from "./owner";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function jsonError(error: unknown, status = 400) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues[0]?.message ?? "הנתונים שהוזנו לא תקינים",
        issues: error.issues,
      },
      { status },
    );
  }

  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status });
  }

  return NextResponse.json({ error: "משהו השתבש. נסו שוב בעוד רגע" }, { status });
}

export function assertAdmin(request: Request) {
  if (process.env.CLIENT_CONFIG) {
    if (!ownerAllowed(request.headers)) throw new Error("נדרשת כניסה");
    if (request.method !== "GET" && request.headers.get("origin") !== "https://" + process.env.SITE_HOST) {
      throw new Error("מקור בקשה לא תקין");
    }
    return;
  }
  const apiKey = process.env.ADMIN_API_KEY;

  if (!apiKey) {
    return;
  }

  if (request.headers.get("x-admin-api-key") !== apiKey) {
    throw new Error("אין הרשאה לבצע את הפעולה הזו");
  }
}
