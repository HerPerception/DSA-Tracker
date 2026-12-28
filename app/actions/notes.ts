"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

function notePage(problemId: number, query = "") {
  return `/problems/${problemId}/note${query ? `?${query}` : ""}`;
}

export async function addPracticeNoteAction(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const rawProblemId = formData.get("problemId");
  const problemId = typeof rawProblemId === "string" ? Number(rawProblemId) : NaN;
  const note = formData.get("note");
  const reSolvedWithoutNotes = formData.get("reSolvedWithoutNotes") === "yes";

  if (!Number.isSafeInteger(problemId) || problemId <= 0) {
    redirect("/");
  }

  if (typeof note !== "string" || Array.from(note.trim()).length < 100) {
    redirect(notePage(problemId, "error=length"));
  }

  if (!reSolvedWithoutNotes) {
    redirect(notePage(problemId, "error=confirm"));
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

  const { error: insertError } = await supabase.from("practice_notes").insert({
    person_id: personId,
    problem_id: problemId,
    note: note.trim(),
    re_solved_without_notes: true,
  });

  if (insertError) {
    redirect(notePage(problemId, "error=save"));
  }

  redirect(notePage(problemId, "saved=1"));
}
