import { NextResponse } from "next/server";

/** Coarse gate: hide /admin entirely from visitors with no Supabase session cookie.
 *  The real role/MFA checks happen on the server in app/admin/layout.tsx. */
export function proxy(request: Request) {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith("/admin")) return NextResponse.next();
  const hasSession = request.headers
    .get("cookie")
    ?.split(";")
    .some((part) => /sb-.*-auth-token/.test(part.trim()));
  if (!hasSession) {
    return new Response("Not Found", { status: 404 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
