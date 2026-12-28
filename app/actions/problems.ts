"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function startProblemAction(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const rawProblemId = formData.get("problemId");
  const problemId = typeof rawProblemId === "string" ? Number(rawProblemId) : NaN;

  if (!Number.isSafeInteger(problemId) || problemId <= 0) {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const personId = authData?.claims?.sub;

  if (authError || typeof personId !== "string") {
    redirect("/login");
  }

  const { data: problem, error: problemError } = await supabase
    .from("problems")
    .select("id, topic_slug, url")
    .eq("id", problemId)
    .maybeSingle();

  if (problemError || !problem) {
    redirect("/");
  }

  let targetUrl: URL;

  try {
    targetUrl = new URL(problem.url);
  } catch {
    redirect(`/topics/${problem.topic_slug}?start=error`);
  }

  const allowedHosts = new Set([
    "leetcode.com",
    "www.leetcode.com",
    "hackerrank.com",
    "www.hackerrank.com",
  ]);

  if (targetUrl.protocol !== "https:" || !allowedHosts.has(targetUrl.hostname)) {
    redirect(`/topics/${problem.topic_slug}?start=error`);
  }

  const { error: startError } = await supabase.from("started").insert({
    person_id: personId,
    problem_id: problem.id,
  });

  if (startError?.code === "42501") {
    redirect(`/topics/${problem.topic_slug}?start=locked`);
  }

  if (startError && startError.code !== "23505") {
    redirect(`/topics/${problem.topic_slug}?start=error`);
  }

  redirect(problem.url);
}
