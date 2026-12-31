import { redirect } from "next/navigation";
import { ResumesProvider } from "@/components/applications/resumes-context";
import { AppHeader } from "@/components/layout/app-header";
import { DemoBanner } from "@/components/layout/demo-banner";
import { TimeZone } from "@/components/layout/time-zone";
import { requireUser } from "@/server/auth/session";
import { googleOAuthConfig } from "@/server/env";
import { DEMO_LIFETIME_HOURS } from "@/server/services/demo-workspace";
import { getGmailConnection } from "@/server/services/gmail-connection";
import { countUnreadNotifications } from "@/server/services/notifications";
import { refreshFollowUpReminders } from "@/server/services/reminders";
import { listResumes } from "@/server/services/resumes";
import { countOpenReviewItems } from "@/server/services/review";
import { getAssessmentReminders } from "@/server/services/settings";
import { userExists } from "@/server/services/users";

export default async function AppLayout({
  children,
  drawer,
}: {
  children: React.ReactNode;
  /** Application details opened from a list, shown over the page. */
  drawer: React.ReactNode;
}) {
  const user = await requireUser();
  // An expired demo's workspace is gone even if its session is still valid.
  if (user.isDemo && !(await userExists(user.id))) {
    redirect("/auth/demo-ended");
  }
  // No scheduled jobs yet, so due follow-ups are found while the app is in use.
  await refreshFollowUpReminders(user.id);
  const [reviewCount, unreadNotifications, gmail, reminders, resumes] =
    await Promise.all([
      countOpenReviewItems(user.id),
      countUnreadNotifications(user.id),
      getGmailConnection(user.id),
      getAssessmentReminders(user),
      listResumes(user.id),
    ]);

  return (
    <ResumesProvider value={resumes}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#content"
          className="sr-only z-40 rounded-md bg-primary font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        {user.isDemo && <DemoBanner lifetimeHours={DEMO_LIFETIME_HOURS} />}
        <AppHeader
          user={user}
          reviewCount={reviewCount}
          unreadNotifications={unreadNotifications}
          gmail={gmail}
          gmailAvailable={googleOAuthConfig() !== null}
        />
        {/* Phones leave room for the navigation along the bottom edge. */}
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[96rem] flex-1 px-4 pt-6 pb-22 outline-none md:px-6 md:pb-8"
        >
          {children}
        </main>
        {drawer}
        {reminders && <TimeZone saved={reminders.timeZone} />}
      </div>
    </ResumesProvider>
  );
}
