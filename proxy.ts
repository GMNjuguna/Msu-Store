import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

/** Refresh the Supabase session on every request and write refreshed auth
 *  cookies back onto the response. Required by @supabase/ssr to avoid random
 *  logouts (especially in installed/long-lived PWA sessions). */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet, headers) {
            for (const { name, value } of cookiesToSet) {
              request.cookies.set(name, value);
            }
            supabaseResponse = NextResponse.next({ request });
            for (const { name, value, options } of cookiesToSet) {
              supabaseResponse.cookies.set(name, value, options);
            }
            for (const [headerName, headerValue] of Object.entries(headers)) {
              supabaseResponse.headers.set(headerName, headerValue);
            }
          },
        },
      });
      await supabase.auth.getUser();
    } catch {
      /* session refresh is best effort; render checks auth itself */
    }
  }

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/admin")) {
    const hasSession = request.cookies
      .getAll()
      .some((part) => /sb-.*-auth-token/.test(part.name));
    if (!hasSession) {
      const blocked = new NextResponse("Not Found", { status: 404 });
      for (const cookie of supabaseResponse.cookies.getAll()) blocked.cookies.set(cookie);
      for (const [name, value] of supabaseResponse.headers.entries()) {
        if (name.toLowerCase() === "cache-control" || name.toLowerCase() === "pragma" || name.toLowerCase() === "expires") {
          blocked.headers.set(name, value);
        }
      }
      return blocked;
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Run everywhere except static assets and metadata; session refresh must
     * cover pages, server actions and routes.
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|icon|apple-touch-icon|og.png|.*\\.(?:png|svg|jpg|jpeg|webp|ico)).*)",
  ],
};
