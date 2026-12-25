import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/components/auth/password-forms";
import { FocusedPage } from "@/components/layout/focused-page";
import { DEFAULT_AUTHENTICATED_PATH } from "@/lib/auth/routes";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Choose a new password" };

/** Where the reset link leads, once the callback has signed the person in. */
export default async function NewPasswordPage() {
  const { email } = await requireUser();
  // Demo workspaces have no email or password.
  if (!email) redirect(DEFAULT_AUTHENTICATED_PATH);

  return (
    <FocusedPage home={DEFAULT_AUTHENTICATED_PATH}>
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            Choose a new password
          </h1>
          <p className="[overflow-wrap:anywhere] text-muted-foreground">
            For {email}
          </p>
        </div>
        <NewPasswordForm email={email} />
      </div>
    </FocusedPage>
  );
}
