import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { startProblemAction } from "@/app/actions/problems";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { getTopicProgress } from "@/lib/topic-progress";

type TopicPageProps = {
  params: Promise<{ topicSlug: string }>;
  searchParams: Promise<{ start?: string; submitted?: string; reviewed?: string }>;
};

type Problem = {
  id: number;
  problem_order: number;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  source: "LeetCode" | "HackerRank";
  url: string;
};

type DefenceSummary = {
  id: number;
  person_id: string;
  problem_id: number;
  revision_number: number;
  created_at: string;
};

type ReviewSummary = {
  defence_id: number;
  reviewer_id: string;
  decision: "accepted" | "needs_revision";
};

export default async function TopicPage({ params, searchParams }: TopicPageProps) {
  await connection();
  const [{ topicSlug }, query] = await Promise.all([params, searchParams]);

  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const supabase = await createClient();
  const { data: claims, error: authError } = await supabase.auth.getClaims();

  if (authError || !claims?.claims) {
    redirect("/login");
  }

  const personId = claims.claims.sub;

  if (typeof personId !== "string") {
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

  const { data: allTopicProgress, error: progressError } = await getTopicProgress(supabase, personId);
  if (progressError || !allTopicProgress) {
    return <SetupMessage />;
  }

  const topicProgress = allTopicProgress.find((item) => item.slug === topic.slug);
  if (!topicProgress) {
    notFound();
  }

  if (!topicProgress.unlocked) {
    return <LockedTopicPage title={topic.title} topicOrder={topic.topic_order} />;
  }

  const { data, error: problemsError } = await supabase
    .from("problems")
    .select("id, problem_order, title, difficulty, source, url")
    .eq("topic_slug", topicSlug)
    .order("problem_order");

  const problems = (data ?? []) as Problem[];
  const { data: startedRows, error: startedError } = await supabase
    .from("started")
    .select("problem_id")
    .eq("person_id", personId);
  const startedProblemIds = new Set((startedRows ?? []).map((row) => row.problem_id));
  const { data: defenceRows, error: defencesError } = await supabase
    .from("defences")
    .select("id, person_id, problem_id, revision_number, created_at")
    .order("revision_number", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  const { data: reviewRows, error: reviewsError } = await supabase
    .from("reviews")
    .select("defence_id, reviewer_id, decision");
  const latestDefenceByPersonProblem = new Map<string, DefenceSummary>();

  for (const defence of (defenceRows ?? []) as DefenceSummary[]) {
    const key = `${defence.person_id}:${defence.problem_id}`;
    if (!latestDefenceByPersonProblem.has(key)) {
      latestDefenceByPersonProblem.set(key, defence);
    }
  }

  const reviewsByDefenceId = new Map<number, ReviewSummary>();
  for (const review of (reviewRows ?? []) as ReviewSummary[]) {
    reviewsByDefenceId.set(review.defence_id, review);
  }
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

      <section className="topic-progress-panel" aria-label="Your topic progress">
        <div className="topic-progress-heading">
          <h2>{topicProgress.complete ? "Topic accepted" : "Your progress"}</h2>
          <span>{topicProgress.acceptedCount} of {topicProgress.problemCount} accepted · {topicProgress.percent}%</span>
        </div>
        <div
          className="topic-progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={topicProgress.problemCount}
          aria-valuenow={topicProgress.acceptedCount}
          aria-label={`${topic.title} accepted problems`}
        >
          <span style={{ width: `${topicProgress.percent}%` }} />
        </div>
      </section>
      {topicProgress.blocked ? (
        <p className="topic-blocked-message" role="status">
          Your submitted defences are waiting for review. The next topic unlocks when all your problems here are accepted.
        </p>
      ) : null}

      {query.start === "error" ? (
        <p className="form-message" role="alert">We couldn’t record that start. Please try again.</p>
      ) : null}
      {query.start === "locked" ? (
        <p className="form-message" role="alert">This topic is still locked. Accept every problem in the previous topic first.</p>
      ) : null}
      {query.submitted === "1" ? (
        <p className="submission-confirmation" role="status">Your defence has been submitted.</p>
      ) : null}
      {query.reviewed === "1" ? (
        <p className="submission-confirmation" role="status">Your review has been submitted.</p>
      ) : null}

      {startedError ? (
        <section className="catalog-message" role="alert">
          <h2>Problem tracking needs setup.</h2>
          <p>Apply the latest SQL migration from <code>supabase/migrations</code> in your Supabase project, then reload this page.</p>
        </section>
      ) : null}

      {defencesError || reviewsError ? (
        <section className="catalog-message" role="alert">
          <h2>Review tracking needs setup.</h2>
          <p>Apply the latest SQL migration from <code>supabase/migrations</code> in your Supabase project, then reload this page.</p>
        </section>
      ) : null}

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
                      <span className="problem-title">{problem.title}</span>
                      {renderProblemStatusActions({
                        problem,
                        startedError: Boolean(startedError),
                        started: startedProblemIds.has(problem.id),
                        latestOwnDefence: latestDefenceByPersonProblem.get(`${personId}:${problem.id}`),
                        latestPartnerDefence: [...latestDefenceByPersonProblem.values()].find(
                          (defence) => defence.problem_id === problem.id && defence.person_id !== personId,
                        ),
                        reviewsByDefenceId,
                        reviewsUnavailable: Boolean(defencesError || reviewsError),
                      })}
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

function renderProblemStatusActions({
  problem,
  startedError,
  started,
  latestOwnDefence,
  latestPartnerDefence,
  reviewsByDefenceId,
  reviewsUnavailable,
}: {
  problem: Problem;
  startedError: boolean;
  started: boolean;
  latestOwnDefence: DefenceSummary | undefined;
  latestPartnerDefence: DefenceSummary | undefined;
  reviewsByDefenceId: Map<number, ReviewSummary>;
  reviewsUnavailable: boolean;
}) {
  const ownReview = latestOwnDefence ? reviewsByDefenceId.get(latestOwnDefence.id) : undefined;
  const partnerReview = latestPartnerDefence ? reviewsByDefenceId.get(latestPartnerDefence.id) : undefined;
  const reviewPending = !reviewsUnavailable && latestOwnDefence && latestPartnerDefence && !partnerReview;

  let status = "Not started";
  let statusClassName = "problem-status-not-started";

  if (startedError || (reviewsUnavailable && started)) {
    status = "Unavailable";
    statusClassName = "problem-status-unavailable";
  } else if (ownReview?.decision === "accepted") {
    status = "Accepted";
    statusClassName = "problem-status-accepted";
  } else if (ownReview?.decision === "needs_revision") {
    status = "Needs Revision";
    statusClassName = "problem-status-needs-revision";
  } else if (latestOwnDefence) {
    status = "Submitted";
    statusClassName = "problem-status-submitted";
  } else if (started) {
    status = "Started";
    statusClassName = "problem-status-started";
  }

  return (
    <>
      <div className="problem-meta">
        <span className="problem-source">{problem.source}</span>
        <span className={`problem-status ${statusClassName}`}>{status}</span>
      </div>
      {startedError ? (
        <button className="problem-open-button" disabled type="button">Start unavailable</button>
      ) : reviewsUnavailable && started ? (
        <button className="problem-open-button" disabled type="button">Tracking unavailable</button>
      ) : latestOwnDefence ? (
        <Link className="problem-open-button" href={`/problems/${problem.id}/defence`}>
          {ownReview?.decision === "needs_revision" ? "Improve defence" : "View your defence"}
        </Link>
      ) : started ? (
        reviewsUnavailable ? (
          <button className="problem-open-button" disabled type="button">Defence unavailable</button>
        ) : (
          <Link className="problem-open-button" href={`/problems/${problem.id}/defence`}>Submit defence</Link>
        )
      ) : (
        <form action={startProblemAction}>
          <input name="problemId" type="hidden" value={problem.id} />
          <button className="problem-open-button" type="submit">Start and open</button>
        </form>
      )}
      {reviewPending ? (
        <Link className="problem-review-link" href={`/reviews/${latestPartnerDefence.id}`}>Review partner’s defence</Link>
      ) : null}
      {latestOwnDefence && latestPartnerDefence ? (
        <Link className="problem-review-link" href={`/problems/${problem.id}/compare`}>Compare approaches</Link>
      ) : null}
      {ownReview?.decision === "accepted" ? (
        <Link className="problem-review-link" href={`/problems/${problem.id}/note`}>Add a fresh note</Link>
      ) : null}
    </>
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

function LockedTopicPage({ title, topicOrder }: { title: string; topicOrder: number }) {
  return (
    <main className="app-shell">
      <PageHeader />
      <section className="catalog-message topic-locked-message" role="status">
        <p className="eyebrow">Topic {topicOrder} · Locked</p>
        <h1>{title} is not open yet.</h1>
        <p className="intro">Accept every problem in the previous topic to unlock this one.</p>
        <Link className="back-link" href="/">Back to your roadmap</Link>
      </section>
    </main>
  );
}

function SetupMessage() {
  return (
    <main className="app-shell">
      <PageHeader />
      <section className="catalog-message" role="alert">
        <h1>Progress tracking needs setup.</h1>
        <p>Apply the latest SQL migration from <code>supabase/migrations</code> in your Supabase project, then reload this page.</p>
        <Link className="back-link" href="/">Back to the roadmap</Link>
      </section>
    </main>
  );
}
