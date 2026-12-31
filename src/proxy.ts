import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "./lib/auth-validation";
import { getSupabaseConfig } from "./lib/supabase/config";

function isApiPath(pathname: string) {
  return pathname === "/api/records" ||
    pathname === "/api/settings" ||
    pathname === "/api/task-statuses" ||
    pathname === "/api/workspaces";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthPage = pathname === "/login" || pathname === "/register" || pathname === "/forgot-password";
  const isLoginOrRegister = pathname === "/login" || pathname === "/register";
  const isProtectedPage = ["/dashboard", "/workspace", "/account"].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isProtectedApi = isApiPath(pathname);

  if (!isProtectedPage && !isProtectedApi && !isAuthPage) return NextResponse.next();

  const config = getSupabaseConfig();
  if (!config) {
    if (isAuthPage) return NextResponse.next();
    if (process.env.NODE_ENV === "development") return NextResponse.next();
    if (isProtectedApi) {
      return NextResponse.json({ error: "Supabase authentication is not configured." }, { status: 503 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("error", "auth_not_configured");
    return NextResponse.redirect(loginUrl);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookieOptions: { secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      }
    }
  });

  let user;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error && (error.status ?? 0) >= 500) {
      return isProtectedApi
        ? NextResponse.json({ error: "Unable to verify the Supabase session. Please try again." }, { status: 503 })
        : new NextResponse("Unable to verify your session. Please try again.", { status: 503 });
    }
    user = data.user;
  } catch {
    return isProtectedApi
      ? NextResponse.json({ error: "Unable to verify the Supabase session. Please try again." }, { status: 503 })
      : new NextResponse("Unable to verify your session. Please try again.", { status: 503 });
  }

  if (!user) {
    if (isAuthPage) return response;
    if (isProtectedApi) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    const redirectResponse = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie);
    return redirectResponse;
  }

  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  if (isLoginOrRegister) {
    const destination = pathname === "/login"
      ? safeRedirectPath(request.nextUrl.searchParams.get("next"))
      : "/dashboard";
    const redirectResponse = NextResponse.redirect(new URL(destination, request.url));
    for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie);
    redirectResponse.headers.set("Cache-Control", "private, no-store, max-age=0");
    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/workspace/:path*",
    "/account/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/api/records",
    "/api/settings",
    "/api/task-statuses",
    "/api/workspaces"
  ]
};
