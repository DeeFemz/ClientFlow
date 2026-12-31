"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const client = createSupabaseBrowserClient();

  async function signOut() {
    if (!client) {
      setError("Supabase authentication is not configured.");
      return;
    }

    setIsSigningOut(true);
    setError("");
    try {
      const { error: signOutError } = await client.auth.signOut({ scope: "local" });
      if (signOutError) {
        setError(signOutError.message);
        setIsSigningOut(false);
        return;
      }

      router.replace("/login?loggedOut=1");
      router.refresh();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "Unable to sign out. Please try again.");
      setIsSigningOut(false);
    }
  }

  if (!client) return null;

  return <div>
    {error && <p role="alert" className="live-error">{error}</p>}
    <button className="mobile-refresh-action" type="button" onClick={() => void signOut()} disabled={isSigningOut}>
      {isSigningOut ? "Signing out..." : "Sign out"}
    </button>
  </div>;
}
