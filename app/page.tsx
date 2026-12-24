import { redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export default async function Home() {
  await connection();

  if (!getSupabaseConfig()) {
    return (
      <main className="page-shell">
        <section className="welcome-card" aria-labelledby="page-title">
          <p className="eyebrow">Setup needed</p>
          <h1 id="page-title">Connect Supabase</h1>
          <p className="intro">
            Add your Supabase project URL and publishable key to <code>.env.local</code>,
            then restart the development server.
          </p>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect("/login");
  }

  return (
    <main className="page-shell">
      <section className="welcome-card" aria-labelledby="page-title">
        <p className="eyebrow">A shared space to keep learning</p>
        <h1 id="page-title">DSA Practice Tracker</h1>
        <p className="intro">
          You’re signed in. Your topic list and practice progress will appear here
          as the tracker features are built.
        </p>
        <form action={signOutAction}>
          <button className="sign-out-button" type="submit">Sign out</button>
        </form>
      </section>
    </main>
  );
}
