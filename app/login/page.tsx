import { redirect } from "next/navigation";
import { signInAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  const configured = Boolean(getSupabaseConfig());

  if (configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();

    if (data?.claims) {
      redirect("/");
    }
  }

  const errorMessage = error === "credentials"
    ? "We couldn’t sign you in. Check your email and password."
    : error === "setup"
      ? "Supabase is not configured yet. Add the project URL and publishable key to .env.local."
      : null;

  return (
    <main className="page-shell" id="main-content" tabIndex={-1}>
      <section className="welcome-card login-card" aria-labelledby="page-title">
        <p className="eyebrow">Private practice space</p>
        <h1 id="page-title">Sign in</h1>
        <p className="intro">Use the email and password for your account.</p>

        {!configured ? (
          <p className="form-message" role="status">
            Add your Supabase project URL and publishable key to <code>.env.local</code>,
            then restart the development server.
          </p>
        ) : (
          <form className="login-form" action={signInAction}>
            <label htmlFor="email">Email</label>
            <input
              autoComplete="email"
              autoCapitalize="none"
              id="email"
              name="email"
              required
              type="email"
            />

            <label htmlFor="password">Password</label>
            <input
              autoComplete="current-password"
              id="password"
              name="password"
              required
              type="password"
            />

            {errorMessage ? (
              <p className="form-message" role="alert">{errorMessage}</p>
            ) : null}

            <button className="sign-in-button" type="submit">Sign in</button>
          </form>
        )}
      </section>
    </main>
  );
}
