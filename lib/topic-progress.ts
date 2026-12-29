import type { SupabaseClient } from "@supabase/supabase-js";

export type TopicProgress = {
  slug: string;
  phase: string;
  phase_order: number;
  topic_order: number;
  title: string;
  summary: string;
  problemCount: number;
  acceptedCount: number;
  percent: number;
  complete: boolean;
  unlocked: boolean;
  blocked: boolean;
};

type TopicRow = Omit<TopicProgress, "problemCount" | "acceptedCount" | "percent" | "complete" | "unlocked" | "blocked">;
type ProblemRow = { id: number; topic_slug: string };
type DefenceRow = { id: number; problem_id: number; revision_number: number; created_at: string };
type ReviewRow = { defence_id: number; decision: "accepted" | "needs_revision" };

export async function getTopicProgress(supabase: SupabaseClient, personId: string) {
  const [topicsResult, problemsResult, startedResult, defencesResult] = await Promise.all([
    supabase.from("topics").select("slug, phase, phase_order, topic_order, title, summary").order("topic_order"),
    supabase.from("problems").select("id, topic_slug").eq("is_active", true),
    supabase.from("started").select("problem_id").eq("person_id", personId),
    supabase
      .from("defences")
      .select("id, problem_id, revision_number, created_at")
      .eq("person_id", personId)
      .order("revision_number", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
  ]);

  const firstError = topicsResult.error ?? problemsResult.error ?? startedResult.error ?? defencesResult.error;
  if (firstError) {
    return { data: null, error: firstError };
  }

  const topics = (topicsResult.data ?? []) as TopicRow[];
  const problems = (problemsResult.data ?? []) as ProblemRow[];
  const startedProblemIds = new Set((startedResult.data ?? []).map((row) => row.problem_id));
  const latestDefenceByProblem = new Map<number, DefenceRow>();

  for (const defence of (defencesResult.data ?? []) as DefenceRow[]) {
    if (!latestDefenceByProblem.has(defence.problem_id)) {
      latestDefenceByProblem.set(defence.problem_id, defence);
    }
  }

  const latestDefenceIds = [...latestDefenceByProblem.values()].map((defence) => defence.id);
  const reviewsResult = latestDefenceIds.length
    ? await supabase.from("reviews").select("defence_id, decision").in("defence_id", latestDefenceIds)
    : { data: [], error: null };

  if (reviewsResult.error) {
    return { data: null, error: reviewsResult.error };
  }

  const reviewByDefenceId = new Map<number, ReviewRow>();
  for (const review of (reviewsResult.data ?? []) as ReviewRow[]) {
    reviewByDefenceId.set(review.defence_id, review);
  }

  let previousTopicsComplete = true;
  const progress = topics.map((topic): TopicProgress => {
    const topicProblems = problems.filter((problem) => problem.topic_slug === topic.slug);
    let acceptedCount = 0;
    let pendingCount = 0;
    let actionableCount = 0;

    for (const problem of topicProblems) {
      const latestDefence = latestDefenceByProblem.get(problem.id);
      const review = latestDefence ? reviewByDefenceId.get(latestDefence.id) : undefined;

      if (review?.decision === "accepted") {
        acceptedCount += 1;
      } else if (review?.decision === "needs_revision" || !latestDefence) {
        actionableCount += 1;
      } else if (!review && startedProblemIds.has(problem.id)) {
        pendingCount += 1;
      } else {
        actionableCount += 1;
      }
    }

    const problemCount = topicProblems.length;
    const complete = acceptedCount === problemCount;
    const topicProgress: TopicProgress = {
      ...topic,
      problemCount,
      acceptedCount,
      percent: problemCount === 0 ? 100 : Math.round((acceptedCount / problemCount) * 100),
      complete,
      unlocked: previousTopicsComplete,
      blocked: !complete && pendingCount > 0 && actionableCount === 0,
    };

    previousTopicsComplete = previousTopicsComplete && complete;
    return topicProgress;
  });

  return { data: progress, error: null };
}
