import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { signOutAction } from "@/app/actions/auth";
import { addPracticeNoteAction } from "@/app/actions/notes";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

type NotePageProps = {
  params: Promise<{ problemId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
};

type PracticeNote = { id: number; note: string; created_at: string };

export default async function PracticeNotePage({ params, searchParams }: NotePageProps) {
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

  const { data: latestDefence, error: defenceError } = await supabase
    .from("defences")
    .select("id")
    .eq("person_id", personId)
    .eq("problem_id", problem.id)
    .order("revision_number", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (defenceError) {
    return <SetupMessage />;
  }

  const { data: review, error: reviewError } = latestDefence
    ? await supabase.from("reviews").select("decision").eq("defence_id", latestDefence.id).maybeSingle()
    : { data: null, error: null };

  if (reviewError) {
    return <SetupMessage />;
  }

  if (review?.decision !== "accepted") {
    redirect(`/topics/${problem.topic_slug}`);
  }

  const { data: noteRows, error: notesError } = await supabase
    .from("practice_notes")
    .select("id, note, created_at")
    .eq("person_id", personId)
    .eq("problem_id", problem.id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (notesError) {
    return <SetupMessage />;
  }

  const notes = (noteRows ?? []) as PracticeNote[];

  return (
    <main className="app-shell" id="main-content" tabIndex={-1}>
      <PageHeader />
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <Link href="/">Roadmap</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/topics/${problem.topic_slug}`}>{problem.topic_slug.replaceAll("-", " ")}</Link>
        <span aria-hidden="true">/</span>
        <span>Fresh note</span>
      </nav>

      <section className="defence-intro" aria-labelledby="page-title">
        <p className="eyebrow">Accepted problem · new note</p>
        <h1 id="page-title">{problem.title}</h1>
        <p className="intro">Re-solve this problem without opening your old notes, then add what you learned. This note does not need partner review and counts toward a streak only while your topic is blocked.</p>
      </section>

      {query.saved === "1" ? (
        <p className="submission-confirmation" role="status">Your new note was saved.</p>
      ) : null}
      {query.error === "length" ? (
        <p className="form-message" role="alert">Write at least 100 characters.</p>
      ) : null}
      {query.error === "confirm" ? (
        <p className="form-message" role="alert">Confirm that you re-solved the problem without opening your old notes.</p>
      ) : null}
      {query.error === "save" ? (
        <p className="form-message" role="alert">We couldn’t save your note. Please try again.</p>
      ) : null}

      <form action={addPracticeNoteAction} className="activity-form">
        <input name="problemId" type="hidden" value={problem.id} />
        <label className="activity-confirmation">
          <input name="reSolvedWithoutNotes" required type="checkbox" value="yes" />
          I re-solved this problem without looking at my earlier notes.
        </label>
        <div className="defence-field">
          <label htmlFor="practice-note">What did you recall, and what would you do differently next time?</label>
          <p id="practice-note-hint">Write at least 100 characters.</p>
          <textarea aria-describedby="practice-note-hint" id="practice-note" minLength={100} name="note" required rows={6} />
        </div>
        <button className="sign-in-button" type="submit">Save new note</button>
      </form>

      {notes.length ? (
        <section className="activity-history" aria-labelledby="notes-title">
          <h2 id="notes-title">Your earlier notes</h2>
          {notes.map((note) => (
            <article className="activity-entry" key={note.id}>
              <p className="activity-date">{formatLagosDate(note.created_at)}</p>
              <p>{note.note}</p>
            </article>
          ))}
        </section>
      ) : null}
    </main>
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
        <h1>Practice notes need setup.</h1>
        <p>Apply the latest SQL migration from <code>supabase/migrations</code> in your Supabase project, then reload this page.</p>
        <Link className="back-link" href="/">Back to the roadmap</Link>
      </section>
    </main>
  );
}
