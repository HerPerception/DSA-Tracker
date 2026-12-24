"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

function defencePage(problemId: number, query: string) {
  return `/problems/${problemId}/defence${query ? `?${query}` : ""}`;
}

function hasMinimumLength(value: FormDataEntryValue | null): value is string {
  return typeof value === "string" && Array.from(value.trim()).length >= 100;
}

export async function submitDefenceAction(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const rawProblemId = formData.get("problemId");
  const problemId = typeof rawProblemId === "string" ? Number(rawProblemId) : NaN;

  if (!Number.isSafeInteger(problemId) || problemId <= 0) {
    redirect("/");
  }

  const conceptAnswer = formData.get("conceptAnswer");
  const walkthroughAnswer = formData.get("walkthroughAnswer");
  const complexityAnswer = formData.get("complexityAnswer");
  const code = formData.get("code");

  if (
    !hasMinimumLength(conceptAnswer)
    || !hasMinimumLength(walkthroughAnswer)
    || !hasMinimumLength(complexityAnswer)
  ) {
    redirect(defencePage(problemId, "error=answers"));
  }

  if (typeof code !== "string" || !code.trim()) {
    redirect(defencePage(problemId, "error=code"));
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const personId = authData?.claims?.sub;

  if (authError || typeof personId !== "string") {
    redirect("/login");
  }

  const { data: problem, error: problemError } = await supabase
    .from("problems")
    .select("id, topic_slug")
    .eq("id", problemId)
    .maybeSingle();

  if (problemError || !problem) {
    redirect("/");
  }

  const { data: existingDefence, error: existingError } = await supabase
    .from("defences")
    .select("id")
    .eq("person_id", personId)
    .eq("problem_id", problem.id)
    .limit(1)
    .maybeSingle();

  if (existingError) {
    redirect(defencePage(problem.id, "error=setup"));
  }

  if (existingDefence) {
    redirect(defencePage(problem.id, "submitted=1"));
  }

  const { error: insertError } = await supabase.from("defences").insert({
    person_id: personId,
    problem_id: problem.id,
    concept_answer: conceptAnswer,
    walkthrough_answer: walkthroughAnswer,
    complexity_answer: complexityAnswer,
    code,
  });

  if (insertError?.code === "23505") {
    redirect(defencePage(problem.id, "submitted=1"));
  }

  if (insertError) {
    redirect(defencePage(problem.id, "error=submit"));
  }

  redirect(`/topics/${problem.topic_slug}?submitted=1`);
}
