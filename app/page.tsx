import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

type Topic = {
  slug: string;
  phase: string;
  phase_order: number;
  topic_order: number;
  title: string;
  summary: string;
};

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
  const { data: claims, error: authError } = await supabase.auth.getClaims();

  if (authError || !claims?.claims) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("topics")
    .select("slug, phase, phase_order, topic_order, title, summary")
    .order("topic_order");

  if (error) {
    return (
      <main className="app-shell">
        <header className="app-header">
          <Link className="brand-link" href="/">DSA Practice Tracker</Link>
          <form action={signOutAction}>
            <button className="sign-out-button" type="submit">Sign out</button>
          </form>
        </header>
        <section className="catalog-message" aria-labelledby="page-title">
          <p className="eyebrow">One-time setup</p>
          <h1 id="page-title">Load the topic catalog</h1>
          <p className="intro">
            The topic tables are not ready yet. Run the SQL migration from
            <code> supabase/migrations </code> in your Supabase project, then reload this page.
          </p>
        </section>
      </main>
    );
  }

  const topics = (data ?? []) as Topic[];
  const phases = topics.reduce<Topic[][]>((groups, topic) => {
    const phaseIndex = groups.findIndex((group) => group[0]?.phase_order === topic.phase_order);

    if (phaseIndex === -1) {
      groups.push([topic]);
    } else {
      groups[phaseIndex].push(topic);
    }

    return groups;
  }, []);

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand-link" href="/">DSA Practice Tracker</Link>
        <form action={signOutAction}>
          <button className="sign-out-button" type="submit">Sign out</button>
        </form>
      </header>

      <section className="roadmap-intro" aria-labelledby="page-title">
        <p className="eyebrow">Your shared practice roadmap</p>
        <h1 id="page-title">Build your DSA skills, one topic at a time.</h1>
        <p className="intro">
          Choose a topic to see its problems. Your progress and topic locks will appear here
          as those features are added.
        </p>
      </section>

      {phases.length ? (
        <div className="roadmap-phases">
          {phases.map((phaseTopics) => (
            <section className="roadmap-phase" key={phaseTopics[0].phase_order}>
              <div className="phase-heading">
                <span className="phase-number">Phase {phaseTopics[0].phase_order}</span>
                <h2>{phaseTopics[0].phase}</h2>
              </div>
              <div className="topic-grid">
                {phaseTopics.map((topic) => (
                  <Link className="topic-card" href={`/topics/${topic.slug}`} key={topic.slug}>
                    <span className="topic-order">Topic {topic.topic_order}</span>
                    <h3>{topic.title}</h3>
                    <p>{topic.summary}</p>
                    <span className="topic-open">View problems <span aria-hidden="true">→</span></span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="catalog-message">No topics have been added yet.</p>
      )}
    </main>
  );
}
