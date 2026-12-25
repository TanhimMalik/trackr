import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { SampleTimeline } from "@/components/landing/sample-timeline";
import { Stages } from "@/components/landing/stages";
import { StartDemoButton } from "@/components/landing/start-demo-button";
import { LogoMark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PRIVACY_PATH } from "@/lib/auth/routes";

export const metadata: Metadata = {
  title: { absolute: "Callback · Job application tracker" },
};

export default async function LandingPage({ searchParams }: PageProps<"/">) {
  // The sample's dates are relative to today.
  await connection();
  const now = new Date();
  const { demo, account } = await searchParams;
  const notice =
    demo === "ended"
      ? "Your demo workspace has ended. Start a new one any time."
      : account === "deleted"
        ? "Your account and everything in it were deleted."
        : null;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 md:px-6">
      <header className="flex h-16 items-center justify-between gap-4">
        <p className="flex items-center gap-2">
          <LogoMark />
          <span className="text-base font-semibold tracking-tight">
            Callback
          </span>
          <span className="text-muted-foreground max-sm:hidden">
            Job application tracker
          </span>
        </p>
        <nav aria-label="Account" className="flex items-center gap-1">
          <Button variant="ghost" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/signup">Sign up</Link>
          </Button>
        </nav>
      </header>

      <main className="flex flex-1 flex-col gap-16 pt-8 pb-20 md:gap-20 md:pt-14">
        <div className="flex flex-col gap-10">
          {notice && (
            <Notice tone="success" className="w-fit">
              {notice}
            </Notice>
          )}
          <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
            <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">
              See where every job application stands.
            </h1>
            <div className="flex flex-col gap-5">
              <p className="text-base text-pretty">
                Callback records each application as you send it, then reads the
                replies in Gmail to keep its stage up to date. Each update shows
                the sentence behind it.
              </p>
              <div className="flex flex-col gap-2">
                <StartDemoButton size="lg" className="items-start" />
                <p className="text-muted-foreground">
                  No sign-up. You get a private copy of this sample data.
                </p>
              </div>
            </div>
          </div>
          <SampleTimeline now={now} />
        </div>
        <Stages now={now} />
      </main>

      <footer className="flex flex-col gap-2 border-t py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between">
        <p>
          Gmail access is read-only, and whole emails are never stored. You can
          export or delete your data at any time.{" "}
          <Link href={PRIVACY_PATH} className="link">
            Privacy
          </Link>
        </p>
        <p>
          Next.js, TypeScript, Postgres and Supabase.{" "}
          <a href="https://github.com/TanhimMalik/trackr" className="link">
            Source on GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
