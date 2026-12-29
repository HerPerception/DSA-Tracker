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

export async function changePasswordAction(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const currentPassword = formData.get("currentPassword");
  const newPassword = formData.get("newPassword");
  const confirmPassword = formData.get("confirmPassword");

  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    typeof confirmPassword !== "string" ||
    !currentPassword ||
    newPassword.length < 6
  ) {
    redirect("/account/password?error=required");
  }

  if (newPassword !== confirmPassword) {
    redirect("/account/password?error=mismatch");
  }

  if (newPassword === currentPassword) {
    redirect("/account/password?error=unchanged");
  }

  const supabase = await createClient();
  const { data, error: userError } = await supabase.auth.getUser();

  if (userError || !data.user) {
    redirect("/login");
  }

  const { error } = await supabase.auth.updateUser({
    current_password: currentPassword,
    password: newPassword,
  });

  if (error) {
    redirect("/account/password?error=update");
  }

  redirect("/account/password?updated=1");
}
