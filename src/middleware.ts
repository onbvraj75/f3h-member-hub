import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// The public webinar landing page and its sign-up API never need a member session.
const LANDING_PATHS = ["/class", "/api/register"];

// Domains that serve only the landing page (e.g. "familyfinancialfreedomhub.com,www.familyfinancialfreedomhub.com").
// On these, "/" shows the landing page and any other path goes back to "/".
const LANDING_HOSTS = (process.env.LANDING_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

const isLandingPath = (path: string) => LANDING_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();

  if (LANDING_HOSTS.includes(host)) {
    if (path === "/") {
      const to = request.nextUrl.clone();
      to.pathname = "/class";
      return NextResponse.rewrite(to);
    }
    if (isLandingPath(path)) return NextResponse.next();
    const to = request.nextUrl.clone();
    to.pathname = "/";
    return NextResponse.redirect(to);
  }

  if (isLandingPath(path)) return NextResponse.next();
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
