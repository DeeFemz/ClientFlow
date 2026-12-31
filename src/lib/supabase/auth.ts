import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./server";
import { isSupabaseConfigured } from "./config";

export async function getAuthenticatedUser() {
  const client = await createSupabaseServerClient();
  if (!client) return null;

  try {
    const { data, error } = await client.auth.getUser();
    if (error && (error.status ?? 0) >= 500) {
      throw new Error("Unable to verify the Supabase session. Please try again.");
    }

    return data.user;
  } catch {
    throw new Error("Unable to verify the Supabase session. Please try again.");
  }
}

export async function requireAuthenticatedPage(path: string) {
  if (!isSupabaseConfigured() && process.env.NODE_ENV === "development") return null;

  const user = await getAuthenticatedUser();
  if (user) return user;

  redirect(`/login?next=${encodeURIComponent(path)}`);
}

export async function redirectAuthenticatedUser(destination = "/dashboard") {
  if (!isSupabaseConfigured()) return;

  const user = await getAuthenticatedUser();
  if (user) redirect(destination);
}
