"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { DEFAULT_AUTHENTICATED_PATH, SIGN_IN_PATH } from "@/lib/auth/routes";
import { requestPasswordReset, setNewPassword } from "@/server/auth/actions";
import { Field } from "./field";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(
    requestPasswordReset,
    undefined,
  );

  if (state?.notice) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Notice tone="success">{state.notice}</Notice>
        <p className="text-muted-foreground">
          Nothing after a few minutes? Check your spam folder, then try again.
        </p>
        <Button variant="outline" asChild>
          <Link href={SIGN_IN_PATH}>Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state?.error && <Notice>{state.error}</Notice>}
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state?.values?.email}
        error={state?.fieldErrors?.email}
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <p className="text-muted-foreground">
        Remembered it?{" "}
        <Link href={SIGN_IN_PATH} className="link">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function NewPasswordForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState(
    setNewPassword,
    undefined,
  );

  if (state?.notice) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Notice tone="success">{state.notice}</Notice>
        <Button asChild>
          <Link href={DEFAULT_AUTHENTICATED_PATH}>Go to Overview</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state?.error && <Notice>{state.error}</Notice>}
      {/* Tells password managers which account to update. */}
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        error={state?.fieldErrors?.password}
        hint="At least 8 characters"
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
