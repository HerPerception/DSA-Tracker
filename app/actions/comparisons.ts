"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

function comparisonPage(problemId: number, query = "") {
  return `/problems/${problemId}/compare${query ? `?${query}` : ""}`;
}

export async function addComparisonAction(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const rawProblemId = formData.get("problemId");
  const problemId = typeof rawProblemId === "string" ? Number(rawProblemId) : NaN;
  const comparisonText = formData.get("comparisonText");

  if (!Number.isSafeInteger(problemId) || problemId <= 0) {
    redirect("/");
  }

  if (typeof comparisonText !== "string" || Array.from(comparisonText.trim()).length < 100) {
    redirect(comparisonPage(problemId, "error=length"));
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const personId = authData?.claims?.sub;

  if (authError || typeof personId !== "string") {
    redirect("/login");
  }

  const { data: problem, error: problemError } = await supabase
    .from("problems")
    .select("topic_slug")
    .eq("id", problemId)
    .maybeSingle();

  if (problemError || !problem) {
    redirect("/");
  }

  const { error: insertError } = await supabase.from("comparisons").insert({
    person_id: personId,
    problem_id: problemId,
    comparison_text: comparisonText.trim(),
  });

  if (insertError) {
    redirect(comparisonPage(problemId, "error=save"));
  }

  redirect(comparisonPage(problemId, "saved=1"));
}
