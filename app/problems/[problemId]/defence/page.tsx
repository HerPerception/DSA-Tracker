import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { submitDefenceAction } from "@/app/actions/defences";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

type DefencePageProps = {
  params: Promise<{ problemId: string }>;
  searchParams: Promise<{ error?: string; submitted?: string }>;
};

type Defence = {
  concept_answer: string;
  walkthrough_answer: string;
  complexity_answer: string;
  code: string;
  created_at: string;
};

export default async function DefencePage({ params, searchParams }: DefencePageProps) {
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
    .select("id, title, source, topic_slug")
    .eq("id", problemId)
    .maybeSingle();

  if (problemError) {
    return <SetupMessage />;
  }

  if (!problem) {
    notFound();
  }

  const { data: started, error: startedError } = await supabase
    .from("started")
    .select("id")
    .eq("person_id", personId)
    .eq("problem_id", problem.id)
    .maybeSingle();

  if (startedError) {
    return <SetupMessage />;
  }

  if (!started) {
    redirect(`/topics/${problem.topic_slug}`);
  }

  const { data: defence, error: defenceError } = await supabase
    .from("defences")
    .select("concept_answer, walkthrough_answer, complexity_answer, code, created_at")
    .eq("person_id", personId)
    .eq("problem_id", problem.id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (defenceError) {
    return <SetupMessage />;
  }

  const submittedDefence = defence as Defence | null;

  return (
    <main className="app-shell">
      <PageHeader />
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <Link href="/">Roadmap</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/topics/${problem.topic_slug}`}>{problem.topic_slug.replaceAll("-", " ")}</Link>
        <span aria-hidden="true">/</span>
        <span>Defence</span>
      </nav>

      <section className="defence-intro" aria-labelledby="page-title">
        <p className="eyebrow">{problem.source} · Defence</p>
        <h1 id="page-title">{problem.title}</h1>
        {submittedDefence ? (
          <p className="intro">Your defence is submitted and waiting for your partner’s review.</p>
        ) : (
          <p className="intro">Explain your solution in your own words, then paste the code you submitted.</p>
        )}
      </section>

      {query.error === "answers" ? (
        <p className="form-message" role="alert">Each explanation must be at least 100 characters.</p>
      ) : null}
      {query.error === "code" ? (
        <p className="form-message" role="alert">Paste your solution code before submitting.</p>
      ) : null}
      {query.error === "submit" ? (
        <p className="form-message" role="alert">We couldn’t save your defence. Please try again.</p>
      ) : null}
      {query.error === "setup" ? (
        <p className="form-message" role="alert">Defence tracking needs its database migration. Apply the latest SQL file, then reload.</p>
      ) : null}
      {query.submitted === "1" && submittedDefence ? (
        <p className="submission-confirmation" role="status">Your defence has been saved.</p>
      ) : null}

      {submittedDefence ? (
        <section className="submitted-defence" aria-label="Your submitted defence">
          <article className="defence-answer">
            <h2>Concept and problem clues</h2>
            <p>{submittedDefence.concept_answer}</p>
          </article>
          <article className="defence-answer">
            <h2>Walkthrough</h2>
            <p>{submittedDefence.walkthrough_answer}</p>
          </article>
          <article className="defence-answer">
            <h2>Time and space costs</h2>
            <p>{submittedDefence.complexity_answer}</p>
          </article>
          <article className="defence-answer">
            <h2>Submitted code</h2>
            <pre><code>{submittedDefence.code}</code></pre>
          </article>
        </section>
      ) : (
        <form action={submitDefenceAction} className="defence-form">
          <input name="problemId" type="hidden" value={problem.id} />

          <div className="defence-field">
            <label htmlFor="conceptAnswer">Which concept does this use, and what in the problem told you so?</label>
            <p id="concept-hint">Write at least 100 characters.</p>
            <textarea
              aria-describedby="concept-hint"
              id="conceptAnswer"
              minLength={100}
              name="conceptAnswer"
              required
              rows={5}
            />
          </div>

          <div className="defence-field">
            <label htmlFor="walkthroughAnswer">Walk through your code on a small example.</label>
            <p id="walkthrough-hint">Write at least 100 characters.</p>
            <textarea
              aria-describedby="walkthrough-hint"
              id="walkthroughAnswer"
              minLength={100}
              name="walkthroughAnswer"
              required
              rows={5}
            />
          </div>

          <div className="defence-field">
            <label htmlFor="complexityAnswer">What are the time and space costs, and why?</label>
            <p id="complexity-hint">Write at least 100 characters.</p>
            <textarea
              aria-describedby="complexity-hint"
              id="complexityAnswer"
              minLength={100}
              name="complexityAnswer"
              required
              rows={5}
            />
          </div>

          <div className="defence-field">
            <label htmlFor="code">Paste your submitted code</label>
            <textarea autoComplete="off" id="code" name="code" required rows={12} spellCheck={false} />
          </div>

          <button className="sign-in-button" type="submit">Submit defence</button>
        </form>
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

function SetupMessage() {
  return (
    <main className="app-shell">
      <PageHeader />
      <section className="catalog-message" role="alert">
        <h1>Defence tracking needs setup.</h1>
        <p>Apply the latest SQL migration from <code>supabase/migrations</code> in your Supabase project, then reload this page.</p>
        <Link className="back-link" href="/">Back to the roadmap</Link>
      </section>
    </main>
  );
}
