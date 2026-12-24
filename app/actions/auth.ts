"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function signInAction(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const emailValue = formData.get("email");
  const passwordValue = formData.get("password");

  if (typeof emailValue !== "string" || typeof passwordValue !== "string") {
    redirect("/login?error=credentials");
  }

  const email = emailValue.trim();
  const password = passwordValue;

  if (!email || !password) {
    redirect("/login?error=credentials");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect("/login?error=credentials");
  }

  redirect("/");
}

export async function signOutAction() {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
