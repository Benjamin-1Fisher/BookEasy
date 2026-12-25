import { NextResponse, type NextRequest } from "next/server";
import { ownerAllowed } from "./lib/owner";

export function proxy(request: NextRequest) {
  if (!process.env.CLIENT_CONFIG) return NextResponse.next();
  if (!ownerAllowed(request.headers)) {
    return new NextResponse("Owner login required", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="BookEasy"', "Cache-Control": "no-store" },
    });
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/dashboard/:path*", "/api/admin/:path*"] };
