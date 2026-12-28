"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AcceptInvitationPage() {
  const router = useRouter();
  const supabase = createClient();
  const [isChecking, setIsChecking] = useState(Boolean(supabase));
  const [hasSession, setHasSession] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    if (!supabase) {
      return () => {
        isActive = false;
      };
    }

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!isActive) {
        return;
      }

      if (error || !data.session) {
        setMessage("This invitation link is invalid or expired. Ask the project owner to send a new invitation.");
      } else {
        setHasSession(true);
      }

      setIsChecking(false);
    });

    return () => {
      isActive = false;
    };
  }, [supabase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    const formData = new FormData(event.currentTarget);
    const password = formData.get("password");
    const confirmPassword = formData.get("confirmPassword");

    if (typeof password !== "string" || typeof confirmPassword !== "string" || !password) {
      setMessage("Enter and confirm your password.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("The passwords do not match.");
      return;
    }

    const supabase = createClient();

    if (!supabase) {
      setMessage("Supabase is not configured. Add its URL and publishable key to .env.local.");
      return;
    }

    setIsSaving(true);
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setMessage(error.message);
      setIsSaving(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <main className="page-shell" id="main-content" tabIndex={-1}>
      <section className="welcome-card login-card" aria-labelledby="page-title">
        <p className="eyebrow">Private practice space</p>
        <h1 id="page-title">Accept invitation</h1>

        {isChecking ? (
          <p className="intro" role="status">Checking your invitation…</p>
        ) : hasSession ? (
          <>
            <p className="intro">Choose a password for your account.</p>
            <form className="login-form" onSubmit={handleSubmit}>
              <label htmlFor="password">Password</label>
              <input
                autoComplete="new-password"
                id="password"
                minLength={6}
                name="password"
                required
                type="password"
              />

              <label htmlFor="confirmPassword">Confirm password</label>
              <input
                autoComplete="new-password"
                id="confirmPassword"
                minLength={6}
                name="confirmPassword"
                required
                type="password"
              />

              {message ? <p className="form-message" role="alert">{message}</p> : null}

              <button className="sign-in-button" disabled={isSaving} type="submit">
                {isSaving ? "Saving…" : "Set password"}
              </button>
            </form>
          </>
        ) : (
          <p className="form-message" role="alert">
            {message ?? (supabase
              ? "This invitation link is invalid or expired. Ask the project owner to send a new invitation."
              : "Supabase is not configured. Add its URL and publishable key to .env.local.")}
          </p>
        )}
      </section>
    </main>
  );
}
