import Link from "next/link";
import { redirect } from "next/navigation";
import { changePasswordAction } from "@/app/actions/auth";
import { AppHeader } from "@/app/components/app-header";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata = {
  title: "Change password | DSA Practice Tracker",
};

type PasswordPageProps = {
  searchParams: Promise<{ error?: string; updated?: string }>;
};

export default async function PasswordPage({ searchParams }: PasswordPageProps) {
  const query = await searchParams;

  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect("/login");
  }

  const errorMessage = query.error === "required"
    ? "Enter your current password and a new password of at least 6 characters."
    : query.error === "mismatch"
      ? "The new passwords do not match."
      : query.error === "unchanged"
        ? "Choose a new password that is different from your current password."
        : query.error === "update"
          ? "We couldn’t change your password. Check your current password and try again."
          : null;

  return (
    <main className="app-shell" id="main-content" tabIndex={-1}>
      <AppHeader />
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <Link href="/">Roadmap</Link>
        <span aria-hidden="true">/</span>
        <span>Change password</span>
      </nav>

      <section className="defence-intro" aria-labelledby="page-title">
        <p className="eyebrow">Account security</p>
        <h1 id="page-title">Change password</h1>
        <p className="intro">Confirm your current password, then choose a new one. Use at least 6 characters.</p>
      </section>

      {query.updated === "1" ? (
        <p className="submission-confirmation" role="status">Your password has been changed.</p>
      ) : null}

      {errorMessage ? <p className="form-message" role="alert">{errorMessage}</p> : null}

      <form action={changePasswordAction} className="password-form">
        <div className="defence-field">
          <label htmlFor="currentPassword">Current password</label>
          <input
            autoComplete="current-password"
            id="currentPassword"
            name="currentPassword"
            required
            type="password"
          />
        </div>

        <div className="defence-field">
          <label htmlFor="newPassword">New password</label>
          <input
            autoComplete="new-password"
            id="newPassword"
            minLength={6}
            name="newPassword"
            required
            type="password"
          />
        </div>

        <div className="defence-field">
          <label htmlFor="confirmPassword">Confirm new password</label>
          <input
            autoComplete="new-password"
            id="confirmPassword"
            minLength={6}
            name="confirmPassword"
            required
            type="password"
          />
        </div>

        <button className="sign-in-button" type="submit">Change password</button>
      </form>
    </main>
  );
}
