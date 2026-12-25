import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage({
  searchParams,
}: PageProps<"/signup">) {
  const { next } = await searchParams;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">
          Create your account
        </h1>
        <p className="text-muted-foreground">
          Every application you send, kept up to date from your inbox.
        </p>
      </div>
      <AuthForm
        mode="sign-up"
        next={typeof next === "string" ? next : undefined}
      />
    </div>
  );
}
