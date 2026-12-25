import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/password-forms";
import { Notice } from "@/components/ui/notice";

export const metadata: Metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({
  searchParams,
}: PageProps<"/forgot-password">) {
  const { error } = await searchParams;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">
          Reset your password
        </h1>
        <p className="text-muted-foreground">
          Get a link by email to choose a new one.
        </p>
      </div>
      {error === "link" && (
        <Notice>
          That link didn&apos;t work. Each one works once, for a limited time,
          and only in the browser that asked for it. Send a new one.
        </Notice>
      )}
      <ForgotPasswordForm />
    </div>
  );
}
