import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { addComparisonAction } from "@/app/actions/comparisons";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

type ComparePageProps = {
  params: Promise<{ problemId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
};

type Defence = {
  id: number;
  person_id: string;
  revision_number: number;
  concept_answer: string;
  walkthrough_answer: string;
  complexity_answer: string;
  code: string;
  created_at: string;
};

type Comparison = { id: number; comparison_text: string; created_at: string };

export default async function ComparePage({ params, searchParams }: ComparePageProps) {
  await connection();
  const [{ problemId: rawProblemId }, query] = await Promise.all([params, searchParams]);
  const problemId = Number(rawProblemId);

  if (!Number.isSafeInteger(problemId) || problemId <= 0) {
    notFound();
  }

  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const personId = authData?.claims?.sub;

  if (authError || typeof personId !== "string") {
    redirect("/login");
  }

  const { data: problem, error: problemError } = await supabase
    .from("problems")
    .select("id, title, topic_slug")
    .eq("id", problemId)
    .maybeSingle();

  if (problemError) {
    return <SetupMessage />;
  }

  if (!problem) {
    notFound();
  }

  const [defencesResult, comparisonsResult] = await Promise.all([
    supabase
      .from("defences")
      .select("id, person_id, revision_number, concept_answer, walkthrough_answer, complexity_answer, code, created_at")
      .eq("problem_id", problem.id)
      .order("revision_number", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("comparisons")
      .select("id, comparison_text, created_at")
      .eq("person_id", personId)
      .eq("problem_id", problem.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
  ]);

  if (defencesResult.error || comparisonsResult.error) {
    return <SetupMessage />;
  }

  const latestDefenceByPerson = new Map<string, Defence>();
  for (const defence of (defencesResult.data ?? []) as Defence[]) {
    if (!latestDefenceByPerson.has(defence.person_id)) {
      latestDefenceByPerson.set(defence.person_id, defence);
    }
  }

  const ownDefence = latestDefenceByPerson.get(personId);
  const partnerDefence = [...latestDefenceByPerson.values()].find((defence) => defence.person_id !== personId);

  if (!ownDefence || !partnerDefence) {
    redirect(`/topics/${problem.topic_slug}`);
  }

  const comparisons = (comparisonsResult.data ?? []) as Comparison[];

  return (
    <main className="app-shell" id="main-content" tabIndex={-1}>
      <PageHeader />
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <Link href="/">Roadmap</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/topics/${problem.topic_slug}`}>{problem.topic_slug.replaceAll("-", " ")}</Link>
        <span aria-hidden="true">/</span>
        <span>Compare</span>
      </nav>

      <section className="defence-intro" aria-labelledby="page-title">
        <p className="eyebrow">Compare approaches</p>
        <h1 id="page-title">{problem.title}</h1>
        <p className="intro">Look at both submitted defences, then write what differs and what you learned.</p>
      </section>

      {query.saved === "1" ? (
        <p className="submission-confirmation" role="status">Your comparison was saved.</p>
      ) : null}
      {query.error === "length" ? (
        <p className="form-message" role="alert">Write at least 100 characters.</p>
      ) : null}
      {query.error === "save" ? (
        <p className="form-message" role="alert">We couldn’t save your comparison. Please try again.</p>
      ) : null}

      <section className="comparison-defences" aria-label="Both submitted defences">
        <DefenceCard title="Your defence" defence={ownDefence} />
        <DefenceCard title="Your partner’s defence" defence={partnerDefence} />
      </section>

      <form action={addComparisonAction} className="activity-form">
        <input name="problemId" type="hidden" value={problem.id} />
        <div className="defence-field">
          <label htmlFor="comparisonText">What is different, and which approach would you choose in another problem?</label>
          <p id="comparison-hint">Write at least 100 characters. This stays in your account and counts toward a streak only while your topic is blocked.</p>
          <textarea aria-describedby="comparison-hint" id="comparisonText" minLength={100} name="comparisonText" required rows={6} />
        </div>
        <button className="sign-in-button" type="submit">Save comparison</button>
      </form>

      {comparisons.length ? (
        <section className="activity-history" aria-labelledby="comparison-history-title">
          <h2 id="comparison-history-title">Your earlier comparisons</h2>
          {comparisons.map((comparison) => (
            <article className="activity-entry" key={comparison.id}>
              <p className="activity-date">{formatLagosDate(comparison.created_at)}</p>
              <p>{comparison.comparison_text}</p>
            </article>
          ))}
        </section>
      ) : null}
    </main>
  );
}

function DefenceCard({ title, defence }: { title: string; defence: Defence }) {
  return (
    <article className="comparison-defence-card">
      <h2>{title} · revision {defence.revision_number}</h2>
      <div className="defence-answer">
        <h3>Concept and problem clues</h3>
        <p>{defence.concept_answer}</p>
      </div>
      <div className="defence-answer">
        <h3>Walkthrough</h3>
        <p>{defence.walkthrough_answer}</p>
      </div>
      <div className="defence-answer">
        <h3>Time and space costs</h3>
        <p>{defence.complexity_answer}</p>
      </div>
      <div className="defence-answer">
        <h3>Submitted code</h3>
        <pre><code>{defence.code}</code></pre>
      </div>
    </article>
  );
}

function formatLagosDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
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

function SetupMessage() {
  return (
    <main className="app-shell" id="main-content" tabIndex={-1}>
      <PageHeader />
      <section className="catalog-message" role="alert">
        <h1>Comparisons need setup.</h1>
        <p>Apply the latest SQL migration from <code>supabase/migrations</code> in your Supabase project, then reload this page.</p>
        <Link className="back-link" href="/">Back to the roadmap</Link>
      </section>
    </main>
  );
}
