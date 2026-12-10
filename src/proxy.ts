import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";

/**
 * Next.js 16 proxy (formerly middleware) — optimistic redirect only.
 *
 * Cookie-presence checks are NOT authorization (ADR-008): a forged
 * cookie passes this proxy. Every protected page/RSC additionally
 * calls requireSessionUser()/getSessionUser() on the server, and every
 * API handler validates the session and ownership itself.
 */
export function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/c/:path*", "/settings/:path*"],
};
