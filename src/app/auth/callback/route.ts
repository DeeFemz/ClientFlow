import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/auth-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const isRecovery = requestUrl.searchParams.get("flow") === "recovery";
  const errorDestination = isRecovery ? "/forgot-password?error=invalid_recovery" : "/login?error=invalid_confirmation";
  const code = requestUrl.searchParams.get("code");
  const client = await createSupabaseServerClient({ allowCookieWrites: true });

  if (!code || !client) return NextResponse.redirect(new URL(errorDestination, request.url));

  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL(errorDestination, request.url));

  const destination = isRecovery
    ? "/forgot-password?recovery=1"
    : safeRedirectPath(requestUrl.searchParams.get("next"));

  return NextResponse.redirect(new URL(destination, request.url));
}
