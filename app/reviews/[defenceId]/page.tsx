import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { submitReviewAction } from "@/app/actions/reviews";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

type ReviewPageProps = {
  params: Promise<{ defenceId: string }>;
  searchParams: Promise<{ error?: string; reviewed?: string }>;
};

type Defence = {
  id: number;
  person_id: string;
  problem_id: number;
  revision_number: number;
  concept_answer: string;
  walkthrough_answer: string;
  complexity_answer: string;
  code: string;
};

type Review = {
  decision: "accepted" | "needs_revision";
  comment: string | null;
};

export default async function ReviewPage({ params, searchParams }: ReviewPageProps) {
  await connection();
  const [{ defenceId: rawDefenceId }, query] = await Promise.all([params, searchParams]);
  const defenceId = Number(rawDefenceId);

  if (!Number.isSafeInteger(defenceId) || defenceId <= 0) {
    notFound();
  }

  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const reviewerId = authData?.claims?.sub;

  if (authError || typeof reviewerId !== "string") {
    redirect("/login");
  }

  const { data: rawDefence, error: defenceError } = await supabase
    .from("defences")
    .select("id, person_id, problem_id, revision_number, concept_answer, walkthrough_answer, complexity_answer, code")
    .eq("id", defenceId)
    .maybeSingle();

  if (defenceError) {
    return <SetupMessage />;
  }

  if (!rawDefence || rawDefence.person_id === reviewerId) {
    notFound();
  }

  const defence = rawDefence as Defence;
  const { data: ownDefence, error: ownDefenceError } = await supabase
    .from("defences")
    .select("id")
    .eq("person_id", reviewerId)
    .eq("problem_id", defence.problem_id)
    .limit(1)
    .maybeSingle();

  if (ownDefenceError) {
    return <SetupMessage />;
  }

  if (!ownDefence) {
    redirect("/");
  }

  const { data: problem, error: problemError } = await supabase
    .from("problems")
    .select("title, topic_slug")
    .eq("id", defence.problem_id)
    .maybeSingle();

  if (problemError) {
    return <SetupMessage />;
  }

  if (!problem) {
    notFound();
  }

  const { data: latestPartnerDefence, error: latestError } = await supabase
    .from("defences")
    .select("id")
    .eq("problem_id", defence.problem_id)
    .neq("person_id", reviewerId)
    .order("revision_number", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestError) {
    return <SetupMessage />;
  }

  const { data: rawReview, error: reviewError } = await supabase
    .from("reviews")
    .select("decision, comment")
    .eq("defence_id", defence.id)
    .maybeSingle();

  if (reviewError) {
    return <SetupMessage />;
  }

  if (!rawReview && latestPartnerDefence?.id !== defence.id) {
    redirect(`/topics/${problem.topic_slug}`);
  }

  const review = rawReview as Review | null;

  return (
    <main className="app-shell" id="main-content" tabIndex={-1}>
      <PageHeader />
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <Link href="/">Roadmap</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/topics/${problem.topic_slug}`}>{problem.topic_slug.replaceAll("-", " ")}</Link>
        <span aria-hidden="true">/</span>
        <span>Partner review</span>
      </nav>

      <section className="defence-intro" aria-labelledby="page-title">
        <p className="eyebrow">Partner review · revision {defence.revision_number}</p>
        <h1 id="page-title">{problem.title}</h1>
        <p className="intro">Read your partner’s defence and accept it or ask for changes with a clear reason.</p>
      </section>

      {query.error === "reason" ? (
        <p className="form-message" role="alert">Give a reason when you request changes.</p>
      ) : null}
      {query.error === "decision" ? (
        <p className="form-message" role="alert">Choose Accept or Needs Revision.</p>
      ) : null}
      {query.error === "submit" ? (
        <p className="form-message" role="alert">We couldn’t save your review. Please try again.</p>
      ) : null}
      {query.error === "setup" ? (
        <p className="form-message" role="alert">Review tracking needs its database migration. Apply the latest SQL file, then reload.</p>
      ) : null}
      {query.reviewed === "1" && review ? (
        <p className="submission-confirmation" role="status">This defence has already been reviewed.</p>
      ) : null}

      <section className="submitted-defence" aria-label="Partner defence">
        <article className="defence-answer">
          <h2>Concept and problem clues</h2>
          <p>{defence.concept_answer}</p>
        </article>
        <article className="defence-answer">
          <h2>Walkthrough</h2>
          <p>{defence.walkthrough_answer}</p>
        </article>
        <article className="defence-answer">
          <h2>Time and space costs</h2>
          <p>{defence.complexity_answer}</p>
        </article>
        <article className="defence-answer">
          <h2>Submitted code</h2>
          <pre><code>{defence.code}</code></pre>
        </article>
      </section>

      {review ? (
        <section className="review-result" aria-labelledby="review-result-title">
          <h2 id="review-result-title">{review.decision === "accepted" ? "Accepted" : "Needs Revision"}</h2>
          {review.comment ? <p>{review.comment}</p> : <p>No comment was added.</p>}
        </section>
      ) : (
        <form action={submitReviewAction} className="review-form">
          <input name="defenceId" type="hidden" value={defence.id} />
          <fieldset>
            <legend>Review decision</legend>
            <label className="review-choice">
              <input name="decision" required type="radio" value="accepted" />
              Accept
            </label>
            <label className="review-choice">
              <input name="decision" required type="radio" value="needs_revision" />
              Needs Revision
            </label>
          </fieldset>
          <div className="defence-field">
            <label htmlFor="review-comment">Comment or reason</label>
            <p id="review-comment-hint">A reason is required for Needs Revision. While blocked, a comment of at least 100 characters also counts this review toward your streak.</p>
            <textarea aria-describedby="review-comment-hint" id="review-comment" name="comment" rows={4} />
          </div>
          <button className="sign-in-button" type="submit">Submit review</button>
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
    <main className="app-shell" id="main-content" tabIndex={-1}>
      <PageHeader />
      <section className="catalog-message" role="alert">
        <h1>Review tracking needs setup.</h1>
        <p>Apply the latest SQL migration from <code>supabase/migrations</code> in your Supabase project, then reload this page.</p>
        <Link className="back-link" href="/">Back to the roadmap</Link>
      </section>
    </main>
  );
}
