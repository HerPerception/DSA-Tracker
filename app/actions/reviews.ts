"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

function reviewPage(defenceId: number, query = "") {
  return `/reviews/${defenceId}${query ? `?${query}` : ""}`;
}

export async function submitReviewAction(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const rawDefenceId = formData.get("defenceId");
  const defenceId = typeof rawDefenceId === "string" ? Number(rawDefenceId) : NaN;
  const decision = formData.get("decision");
  const rawComment = formData.get("comment");

  if (!Number.isSafeInteger(defenceId) || defenceId <= 0) {
    redirect("/");
  }

  if (decision !== "accepted" && decision !== "needs_revision") {
    redirect(reviewPage(defenceId, "error=decision"));
  }

  const comment = typeof rawComment === "string" ? rawComment.trim() : "";

  if (decision === "needs_revision" && !comment) {
    redirect(reviewPage(defenceId, "error=reason"));
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const reviewerId = authData?.claims?.sub;

  if (authError || typeof reviewerId !== "string") {
    redirect("/login");
  }

  const { data: targetDefence, error: targetError } = await supabase
    .from("defences")
    .select("id, person_id, problem_id")
    .eq("id", defenceId)
    .maybeSingle();

  if (targetError || !targetDefence || targetDefence.person_id === reviewerId) {
    redirect("/");
  }

  const { data: ownDefence, error: ownError } = await supabase
    .from("defences")
    .select("id")
    .eq("person_id", reviewerId)
    .eq("problem_id", targetDefence.problem_id)
    .limit(1)
    .maybeSingle();

  if (ownError || !ownDefence) {
    redirect("/");
  }

  const { data: problem, error: problemError } = await supabase
    .from("problems")
    .select("topic_slug")
    .eq("id", targetDefence.problem_id)
    .maybeSingle();

  if (problemError || !problem) {
    redirect("/");
  }

  const { data: latestPartnerDefence, error: latestError } = await supabase
    .from("defences")
    .select("id")
    .eq("problem_id", targetDefence.problem_id)
    .neq("person_id", reviewerId)
    .order("revision_number", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestError || latestPartnerDefence?.id !== targetDefence.id) {
    redirect(`/topics/${problem.topic_slug}`);
  }

  const { error: insertError } = await supabase.from("reviews").insert({
    reviewer_id: reviewerId,
    defence_id: targetDefence.id,
    decision,
    comment: comment || null,
  });

  if (insertError?.code === "23505") {
    redirect(reviewPage(targetDefence.id, "reviewed=1"));
  }

  if (insertError) {
    redirect(reviewPage(targetDefence.id, "error=submit"));
  }

  redirect(`/topics/${problem.topic_slug}?reviewed=1`);
}
