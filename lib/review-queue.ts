import type { SupabaseClient } from "@supabase/supabase-js";

export type ReviewQueueSummary = {
  waitingOnPartner: number;
  readyForReview: number;
  needsChanges: number;
};

type DefenceRow = {
  id: number;
  person_id: string;
  problem_id: number;
  revision_number: number;
  created_at: string;
};

type ReviewRow = {
  defence_id: number;
  reviewer_id: string;
  decision: "accepted" | "needs_revision";
};

export async function getReviewQueueSummary(supabase: SupabaseClient, personId: string) {
  const [defencesResult, reviewsResult] = await Promise.all([
    supabase
      .from("defences")
      .select("id, person_id, problem_id, revision_number, created_at")
      .order("revision_number", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
    supabase.from("reviews").select("defence_id, reviewer_id, decision"),
  ]);

  const error = defencesResult.error ?? reviewsResult.error;
  if (error) {
    return { data: null, error };
  }

  const latestDefenceByPersonProblem = new Map<string, DefenceRow>();
  for (const defence of (defencesResult.data ?? []) as DefenceRow[]) {
    const key = `${defence.person_id}:${defence.problem_id}`;
    if (!latestDefenceByPersonProblem.has(key)) {
      latestDefenceByPersonProblem.set(key, defence);
    }
  }

  const reviewByDefenceId = new Map<number, ReviewRow>();
  for (const review of (reviewsResult.data ?? []) as ReviewRow[]) {
    reviewByDefenceId.set(review.defence_id, review);
  }

  let waitingOnPartner = 0;
  let needsChanges = 0;
  let readyForReview = 0;
  const ownProblemIds = new Set<number>();

  for (const defence of latestDefenceByPersonProblem.values()) {
    if (defence.person_id !== personId) {
      continue;
    }

    ownProblemIds.add(defence.problem_id);
    const review = reviewByDefenceId.get(defence.id);
    if (!review) {
      waitingOnPartner += 1;
    } else if (review.decision === "needs_revision") {
      needsChanges += 1;
    }
  }

  for (const defence of latestDefenceByPersonProblem.values()) {
    if (defence.person_id !== personId && ownProblemIds.has(defence.problem_id) && !reviewByDefenceId.has(defence.id)) {
      readyForReview += 1;
    }
  }

  return {
    data: { waitingOnPartner, readyForReview, needsChanges } satisfies ReviewQueueSummary,
    error: null,
  };
}
