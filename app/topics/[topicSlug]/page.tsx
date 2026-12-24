import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

type TopicPageProps = {
  params: Promise<{ topicSlug: string }>;
};

type Problem = {
  id: number;
  problem_order: number;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  source: "LeetCode" | "HackerRank";
  url: string;
};

export default async function TopicPage({ params }: TopicPageProps) {
  await connection();
  const { topicSlug } = await params;

  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const supabase = await createClient();
  const { data: claims, error: authError } = await supabase.auth.getClaims();

  if (authError || !claims?.claims) {
    redirect("/login");
  }

  const { data: topic, error: topicError } = await supabase
    .from("topics")
    .select("slug, phase, phase_order, topic_order, title, summary")
    .eq("slug", topicSlug)
    .maybeSingle();

  if (topicError) {
    return (
      <main className="app-shell">
        <PageHeader />
        <section className="catalog-message" role="alert">
          <p className="eyebrow">Catalog unavailable</p>
          <h1>We couldn’t load this topic.</h1>
          <p className="intro">Return to the roadmap and try again.</p>
          <Link className="back-link" href="/">← Back to the roadmap</Link>
        </section>
      </main>
    );
  }

  if (!topic) {
    notFound();
  }

  const { data, error: problemsError } = await supabase
    .from("problems")
    .select("id, problem_order, title, difficulty, source, url")
    .eq("topic_slug", topicSlug)
    .order("problem_order");

  const problems = (data ?? []) as Problem[];
  const difficultyGroups = (["Easy", "Medium", "Hard"] as const)
    .map((difficulty) => ({
      difficulty,
      problems: problems.filter((problem) => problem.difficulty === difficulty),
    }))
    .filter((group) => group.problems.length > 0);

  return (
    <main className="app-shell">
      <PageHeader />
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <Link href="/">Roadmap</Link>
        <span aria-hidden="true">/</span>
        <span>{topic.title}</span>
      </nav>

      <section className="topic-intro" aria-labelledby="page-title">
        <p className="eyebrow">Phase {topic.phase_order}: {topic.phase}</p>
        <h1 id="page-title">{topic.title}</h1>
        <p className="intro">{topic.summary}</p>
        <p className="problem-count">{problems.length} practice problems</p>
      </section>

      {problemsError ? (
        <section className="catalog-message" role="alert">
          <h2>We couldn’t load the problems.</h2>
          <p>Return to the roadmap and try again.</p>
        </section>
      ) : problems.length ? (
        <div className="problem-groups">
          {difficultyGroups.map((group) => (
            <section aria-labelledby={`difficulty-${group.difficulty.toLowerCase()}`} className="problem-group" key={group.difficulty}>
              <h2 id={`difficulty-${group.difficulty.toLowerCase()}`} className={`difficulty-heading difficulty-${group.difficulty.toLowerCase()}`}>
                {group.difficulty}
                <span>{group.problems.length} {group.problems.length === 1 ? "problem" : "problems"}</span>
              </h2>
              <ol className="problem-list">
                {group.problems.map((problem) => (
                  <li className="problem-row" key={problem.id}>
                    <span className="problem-order">{problem.problem_order.toString().padStart(2, "0")}</span>
                    <div className="problem-info">
                      <a href={problem.url} rel="noreferrer" target="_blank">{problem.title}</a>
                      <span className="problem-source">{problem.source}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      ) : (
        <p className="catalog-message">No problems have been added to this topic yet.</p>
      )}
    </main>
  );
}

function PageHeader() {
  return (
    <header className="app-header">
      <Link className="brand-link" href="/">DSA Practice Tracker</Link>
      <form action={signOutAction}>
        <button className="sign-out-button" type="submit">Sign out</button>
      </form>
    </header>
  );
}
