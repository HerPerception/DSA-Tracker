import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { getReviewQueueSummary } from "@/lib/review-queue";
import { getStreakStats } from "@/lib/streak";
import { getTopicProgress } from "@/lib/topic-progress";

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

  const personId = claims.claims.sub;
  if (typeof personId !== "string") {
    redirect("/login");
  }

  const [progressResult, streakResult, reviewQueueResult] = await Promise.all([
    getTopicProgress(supabase, personId),
    getStreakStats(supabase, personId),
    getReviewQueueSummary(supabase, personId),
  ]);
  const { data: personProgress, error } = progressResult;
  const { data: streak, error: streakError } = streakResult;
  const { data: reviewQueue, error: reviewQueueError } = reviewQueueResult;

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
          <p className="eyebrow">Progress unavailable</p>
          <h1 id="page-title">We couldn’t load your roadmap progress.</h1>
          <p className="intro">
            Check that all migration files in <code>supabase/migrations</code> are applied in order, then reload this page.
          </p>
        </section>
      </main>
    );
  }

  const topics = personProgress ?? [];
  const phases = topics.reduce<(typeof topics)[]>((groups, topic) => {
    const phaseIndex = groups.findIndex((group) => group[0]?.phase_order === topic.phase_order);

    if (phaseIndex === -1) {
      groups.push([topic]);
    } else {
      groups[phaseIndex].push(topic);
    }

    return groups;
  }, []);
  const currentTopic = topics.find((topic) => !topic.complete);
  const totalProblems = topics.reduce((total, topic) => total + topic.problemCount, 0);
  const totalAccepted = topics.reduce((total, topic) => total + topic.acceptedCount, 0);
  const overallPercent = totalProblems ? Math.round((totalAccepted / totalProblems) * 100) : 0;

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand-link" href="/">DSA Practice Tracker</Link>
        <form action={signOutAction}>
          <button className="sign-out-button" type="submit">Sign out</button>
        </form>
      </header>

      <section className="roadmap-intro" aria-labelledby="page-title">
        <p className="eyebrow">Your practice dashboard</p>
        <h1 id="page-title">Build your DSA skills, one topic at a time.</h1>
        <p className="intro">See your accepted work, review queue, current topic, and streak here.</p>
      </section>

      <section className="dashboard-panel" aria-labelledby="dashboard-summary-title">
        <div className="dashboard-panel-heading">
          <div>
            <p className="eyebrow">At a glance</p>
            <h2 id="dashboard-summary-title">Your progress</h2>
          </div>
          <span className="dashboard-overall-count">{totalAccepted} of {totalProblems} accepted · {overallPercent}%</span>
        </div>
        <div
          className="dashboard-overall-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalProblems}
          aria-valuenow={totalAccepted}
          aria-label="Overall accepted problems"
        >
          <span style={{ width: `${overallPercent}%` }} />
        </div>
        <div className="dashboard-summary-grid">
          <article className="dashboard-stat-card">
            <p className="dashboard-stat-label">Accepted problems</p>
            <p className="dashboard-stat-value">{totalAccepted}<span> / {totalProblems}</span></p>
            <p className="dashboard-stat-detail">Only accepted problems count toward progress.</p>
          </article>
          <article className="dashboard-stat-card">
            <p className="dashboard-stat-label">Current topic</p>
            {currentTopic ? (
              <>
                <p className="dashboard-stat-value dashboard-topic-name">{currentTopic.title}</p>
                <p className="dashboard-stat-detail">
                  {currentTopic.acceptedCount} of {currentTopic.problemCount} accepted
                  {currentTopic.blocked ? " · waiting for review" : ""}
                </p>
                <Link className="dashboard-stat-link" href={`/topics/${currentTopic.slug}`}>Open current topic</Link>
              </>
            ) : (
              <p className="dashboard-stat-detail">You have accepted every problem in the roadmap.</p>
            )}
          </article>
          <article className="dashboard-stat-card" aria-label="Review queue">
            <p className="dashboard-stat-label">Review queue</p>
            {reviewQueueError || !reviewQueue ? (
              <p className="dashboard-stat-detail">Review totals are unavailable. Check the Supabase migrations.</p>
            ) : (
              <div className="dashboard-review-counts">
                <p><strong>{reviewQueue.waitingOnPartner}</strong><span>Waiting on partner</span></p>
                <p><strong>{reviewQueue.readyForReview}</strong><span>Ready for your review</span></p>
                <p><strong>{reviewQueue.needsChanges}</strong><span>Need changes</span></p>
              </div>
            )}
          </article>
        </div>
      </section>

      <section className="streak-panel" aria-labelledby="streak-title">
        <div>
          <p className="eyebrow">Africa/Lagos time</p>
          <h2 id="streak-title">{streakError ? "Streak needs setup" : `Current streak: ${streak?.current ?? 0} days`}</h2>
          <p>
            {streakError
              ? "Apply the latest migration in Supabase to start tracking streaks."
              : streak?.countedToday
                ? "Today’s qualifying activity is recorded."
                : streak?.current
                  ? "Your streak is active through yesterday. Complete a qualifying activity today to keep it going."
                  : "Complete a qualifying activity today to start your streak."}
          </p>
          <p className="streak-rule">Defence submissions count. While blocked, a 100-character review comment, note, or comparison counts too.</p>
        </div>
        {!streakError && streak ? <p className="streak-longest">Longest: {streak.longest} days</p> : null}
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
                {phaseTopics.map((topic) => topic.unlocked ? (
                  <Link className="topic-card" href={`/topics/${topic.slug}`} key={topic.slug}>
                    <span className="topic-order">Topic {topic.topic_order}</span>
                    <h3>{topic.title}</h3>
                    <p>{topic.summary}</p>
                    <div className="topic-progress" aria-label={`${topic.acceptedCount} of ${topic.problemCount} accepted`}>
                      <div
                        className="topic-progress-track"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={topic.problemCount}
                        aria-valuenow={topic.acceptedCount}
                        aria-label={`${topic.title} progress`}
                      >
                        <span style={{ width: `${topic.percent}%` }} />
                      </div>
                      <span>{topic.acceptedCount}/{topic.problemCount} accepted · {topic.percent}%</span>
                    </div>
                    <span className="topic-open">
                      {topic.complete ? "Completed" : topic.blocked ? "Blocked · waiting for review" : "Open topic"}
                      {!topic.complete ? <span aria-hidden="true"> →</span> : null}
                    </span>
                  </Link>
                ) : (
                  <article className="topic-card topic-card-locked" aria-label={`${topic.title}, locked`} key={topic.slug}>
                    <span className="topic-order">Topic {topic.topic_order} · Locked</span>
                    <h3>{topic.title}</h3>
                    <p>{topic.summary}</p>
                    <div className="topic-progress" aria-label={`${topic.acceptedCount} of ${topic.problemCount} accepted`}>
                      <div className="topic-progress-track" aria-hidden="true"><span style={{ width: `${topic.percent}%` }} /></div>
                      <span>{topic.acceptedCount}/{topic.problemCount} accepted · {topic.percent}%</span>
                    </div>
                    <span className="topic-locked-label">Locked until the earlier topics are accepted</span>
                  </article>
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
