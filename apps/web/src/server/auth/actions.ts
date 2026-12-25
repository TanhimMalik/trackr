"use server";

import { redirect } from "next/navigation";
import {
  authErrorMessage,
  forgotPasswordSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  type AuthFormState,
} from "@/lib/auth/forms";
import {
  DEFAULT_AUTHENTICATED_PATH,
  NEW_PASSWORD_PATH,
  SIGN_IN_PATH,
  safeRedirectPath,
} from "@/lib/auth/routes";
import { publicEnv } from "@/lib/env";
import { firstErrorPerField } from "@/lib/forms";
import { upsertUser } from "@/server/services/users";
import { requireUser, sessionUserFromAuthUser } from "./session";
import { createSupabaseServerClient, endSupabaseSession } from "./supabase";

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

/** Links in auth emails return through the callback, which continues to `next`. */
function callbackUrl(next: string): string {
  const url = new URL("/auth/callback", publicEnv().NEXT_PUBLIC_APP_URL);
  url.searchParams.set("next", next);
  return url.toString();
}

export async function signIn(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const values = { email: text(formData, "email") };
  const parsed = signInSchema.safeParse({
    email: values.email,
    password: text(formData, "password"),
  });
  if (!parsed.success) {
    return { fieldErrors: firstErrorPerField(parsed.error), values };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return { error: authErrorMessage(error?.code), values };
  }

  await upsertUser(sessionUserFromAuthUser(data.user));
  redirect(safeRedirectPath(formData.get("next")));
}

export async function signUp(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const values = {
    name: text(formData, "name"),
    email: text(formData, "email"),
  };
  const parsed = signUpSchema.safeParse({
    ...values,
    password: text(formData, "password"),
  });
  if (!parsed.success) {
    return { fieldErrors: firstErrorPerField(parsed.error), values };
  }

  const { name, email, password } = parsed.data;
  const next = safeRedirectPath(formData.get("next"));

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: name ? { name } : {},
      emailRedirectTo: callbackUrl(next),
    },
  });
  if (error) {
    return { error: authErrorMessage(error.code), values };
  }

  // With email confirmation disabled, Supabase signs the user in immediately.
  if (data.session && data.user) {
    await upsertUser(sessionUserFromAuthUser(data.user));
    redirect(next);
  }

  return {
    notice: `We sent a confirmation link to ${email}. Open it to finish creating your account.`,
  };
}

/** Emails a link that signs the person in to choose a new password. */
export async function requestPasswordReset(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const values = { email: text(formData, "email") };
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { fieldErrors: firstErrorPerField(parsed.error), values };
  }

  const { email } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: callbackUrl(NEW_PASSWORD_PATH),
  });
  if (error) {
    console.error("password_reset_failed", { code: error.code ?? error.name });
    return { error: authErrorMessage(error.code), values };
  }

  // Supabase answers the same way when there's no such account.
  return {
    notice: `If ${email} has an account, a reset link is on its way. Open it in this browser.`,
  };
}

/** Sets the password. Supabase signs out every other session when it changes. */
export async function setNewPassword(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const user = await requireUser();
  if (user.isDemo) redirect(DEFAULT_AUTHENTICATED_PATH);

  const parsed = newPasswordSchema.safeParse({
    password: text(formData, "password"),
  });
  if (!parsed.success) {
    return { fieldErrors: firstErrorPerField(parsed.error) };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser(parsed.data);
  if (error) return { error: authErrorMessage(error.code) };

  return { notice: "Password changed. Your other devices will be signed out." };
}

export async function signOut(): Promise<void> {
  await endSupabaseSession();
  redirect(SIGN_IN_PATH);
}
