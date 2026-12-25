"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { AuthFormState } from "@/lib/auth/forms";
import { FORGOT_PASSWORD_PATH } from "@/lib/auth/routes";
import { signIn, signUp } from "@/server/auth/actions";
import { Field } from "./field";

type Mode = "sign-in" | "sign-up";

const COPY = {
  "sign-in": {
    submit: "Sign in",
    pending: "Signing in…",
    switchPrompt: "Don't have an account?",
    switchLabel: "Create one",
    switchHref: "/signup",
  },
  "sign-up": {
    submit: "Create account",
    pending: "Creating account…",
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in",
    switchHref: "/login",
  },
} satisfies Record<Mode, Record<string, string>>;

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    mode === "sign-in" ? signIn : signUp,
    undefined,
  );
  const copy = COPY[mode];
  const switchHref = next
    ? `${copy.switchHref}?next=${encodeURIComponent(next)}`
    : copy.switchHref;

  if (state?.notice) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Notice tone="success">{state.notice}</Notice>
        <Button variant="outline" asChild>
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}

      {state?.error && <Notice>{state.error}</Notice>}

      {mode === "sign-up" && (
        <Field
          label="Name"
          name="name"
          autoComplete="name"
          defaultValue={state?.values?.name}
          error={state?.fieldErrors?.name}
          hint="Optional"
        />
      )}
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state?.values?.email}
        error={state?.fieldErrors?.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        required
        error={state?.fieldErrors?.password}
        hint={mode === "sign-up" ? "At least 8 characters" : undefined}
      />

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? copy.pending : copy.submit}
      </Button>

      <div className="space-y-1 text-muted-foreground">
        {mode === "sign-in" && (
          <p>
            Forgot your password?{" "}
            <Link href={FORGOT_PASSWORD_PATH} className="link">
              Reset it
            </Link>
          </p>
        )}
        <p>
          {copy.switchPrompt}{" "}
          <Link href={switchHref} className="link">
            {copy.switchLabel}
          </Link>
        </p>
      </div>
    </form>
  );
}
