"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Icon } from "./icons";
import { passwordsMatch, safeRedirectPath } from "@/lib/auth-validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "login" | "register" | "forgot-password";
type Feedback = { kind: "error" | "success"; text: string };

const authMessages: Record<string, string> = {
  auth_not_configured: "Supabase authentication is not configured for this deployment.",
  invalid_confirmation: "That confirmation link is invalid or expired. Request a new signup confirmation email.",
  invalid_recovery: "That password reset link is invalid or expired. Request a new password reset email.",
  password_updated: "Your password has been updated. Sign in to continue.",
  confirmed: "Your email is confirmed. Sign in to continue.",
  logged_out: "You have been signed out."
};

export function AuthForm({ mode,notice,nextPath,recovery }:{mode:AuthMode;notice?:string;nextPath?:string;recovery?:boolean}) {
  const router = useRouter();
  const client = createSupabaseBrowserClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(() => {
    if (notice === "invalid_confirmation" || notice === "invalid_recovery" || notice === "auth_not_configured") {
      return { kind: "error", text: authMessages[notice] };
    }
    if (notice && authMessages[notice]) return { kind: "success", text: authMessages[notice] };
    return null;
  });

  useEffect(() => {
    if (mode !== "forgot-password" || !recovery || !client) return;

    let active = true;
    void client.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error || !data.user) {
        setFeedback({ kind: "error", text: authMessages.invalid_recovery });
        return;
      }

      setIsRecovery(true);
      setFeedback(null);
    });

    return () => { active = false; };
  }, [client, mode, recovery]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!client) {
      setFeedback({ kind: "error", text: "Supabase is not configured. Add the project URL and publishable key to your local environment." });
      return;
    }

    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") ?? "").trim();
    const password = String(fields.get("password") ?? "");

    if ((mode === "register" || isRecovery) && !passwordsMatch(password, String(fields.get("confirmPassword") ?? ""))) {
      setFeedback({ kind: "error", text: "The passwords do not match." });
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "login") {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) {
          setFeedback({ kind: "error", text: error.message });
          return;
        }

        const destination = safeRedirectPath(nextPath);
        router.replace(destination);
        router.refresh();
      } else if (mode === "register") {
        const origin = window.location.origin;
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: String(fields.get("fullName") ?? "").trim(),
              workspace_name: String(fields.get("workspaceName") ?? "").trim()
            },
            emailRedirectTo: `${origin}/auth/callback?next=/dashboard`
          }
        });
        if (error) {
          setFeedback({ kind: "error", text: error.message });
          return;
        }

        if (data.session) {
          router.replace("/dashboard");
          router.refresh();
        } else {
          setFeedback({ kind: "success", text: "If this email can be registered, check your inbox for a confirmation link." });
        }
      } else if (isRecovery) {
        const { error } = await client.auth.updateUser({ password });
        if (error) {
          setFeedback({ kind: "error", text: error.message });
          return;
        }

        const { error: signOutError } = await client.auth.signOut({ scope: "local" });
        if (signOutError) {
          setFeedback({ kind: "success", text: "Your password was updated. Sign out and sign in again to continue." });
          return;
        }

        router.replace("/login?passwordUpdated=1");
        router.refresh();
      } else {
        const origin = window.location.origin;
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${origin}/auth/callback?flow=recovery&next=/forgot-password`
        });
        if (error) {
          setFeedback({ kind: "error", text: error.message });
          return;
        }

        setFeedback({ kind: "success", text: "If an account exists for that email, a password reset link has been sent." });
      }
    } catch (error) {
      setFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : "The request could not be completed. Please try again."
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const configured = Boolean(client);
  const disabled = !configured || isSubmitting;

  return <>
    {!configured && <div className="auth-connection-note" role="status"><span className="auth-note-icon">i</span><p><strong>Supabase is not configured.</strong><br/>Add the project URL and publishable key to your local environment to enable account access.</p></div>}
    {feedback && <div className={`auth-connection-note auth-form-message ${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}><span className="auth-note-icon">i</span><p>{feedback.text}</p></div>}
    {isRecovery && <p className="auth-form-intro">Choose a new password for your account.</p>}
    <form className="auth-form" onSubmit={handleSubmit}>
      {mode === "register" && <>
        <label>Workspace name<input type="text" name="workspaceName" autoComplete="organization" placeholder="Your business name" required maxLength={120} disabled={disabled}/></label>
        <label>Your name<input type="text" name="fullName" autoComplete="name" placeholder="Full name" required minLength={2} maxLength={100} disabled={disabled}/></label>
      </>}
      {!(mode === "forgot-password" && isRecovery) && <label>Email address<input type="email" name="email" autoComplete="email" placeholder="you@business.com" required maxLength={254} disabled={disabled}/></label>}
      {(mode !== "forgot-password" || isRecovery) && <>
        <label>{isRecovery ? "New password" : "Password"}<input type="password" name="password" autoComplete={isRecovery ? "new-password" : mode === "login" ? "current-password" : "new-password"} placeholder={isRecovery ? "Choose a new password" : mode === "login" ? "Enter your password" : "Create a password"} required minLength={mode === "login" ? undefined : 8} disabled={disabled}/></label>
        {(mode === "register" || isRecovery) && <label>{isRecovery ? "Confirm new password" : "Confirm password"}<input type="password" name="confirmPassword" autoComplete="new-password" placeholder="Enter your password again" required minLength={8} disabled={disabled}/></label>}
      </>}
      {mode === "register" && <label className="auth-consent"><input type="checkbox" name="terms" required disabled={disabled}/><span>I agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</span></label>}
      <button className="button primary auth-submit" type="submit" disabled={disabled}>
        {isSubmitting ? "Please wait..." : mode === "login" ? "Log in" : mode === "register" ? "Create account" : isRecovery ? "Update password" : "Send reset link"}
        <Icon name="arrow" size={17}/>
      </button>
    </form>
  </>;
}
