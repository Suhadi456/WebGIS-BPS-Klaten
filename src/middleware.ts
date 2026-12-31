import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  DEMO_ADMIN_COOKIE,
  isDatabaseConfigured,
  verifyAdminSessionToken,
} from "@/lib/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isLoginPage = pathname === "/login";
  const isProtectedAdmin =
    pathname === "/admin" || pathname.startsWith("/admin/");

  if (!isProtectedAdmin && !isLoginPage) {
    return NextResponse.next();
  }

  // =========================================================================
  // MODE 1: NEON POSTGRESQL LIVE (COOKIE DEMO DIABAIKAN TOTAL)
  // =========================================================================
  if (isDatabaseConfigured()) {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value ?? "";
    const session = await verifyAdminSessionToken(token);

    if (!session && isProtectedAdmin) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session && isLoginPage) {
      const adminUrl = request.nextUrl.clone();
      adminUrl.pathname = "/admin";
      adminUrl.search = "";
      return NextResponse.redirect(adminUrl);
    }

    return NextResponse.next();
  }

  // =========================================================================
  // MODE 2: DEMO LOKAL (HANYA AKTIF BILA DATABASE_URL BELUM DIKONFIGURASI)
  // =========================================================================
  const hasDemoSession =
    request.cookies.get(DEMO_ADMIN_COOKIE)?.value === "active";

  if (!hasDemoSession && isProtectedAdmin) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (hasDemoSession && isLoginPage) {
    const adminUrl = request.nextUrl.clone();
    adminUrl.pathname = "/admin";
    adminUrl.search = "";
    return NextResponse.redirect(adminUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
