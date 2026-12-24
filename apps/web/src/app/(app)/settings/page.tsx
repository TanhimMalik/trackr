import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { AutoTrackSetting } from "@/components/settings/auto-track-setting";
import { DataControls } from "@/components/settings/data-controls";
import { EmailAutomationSettings } from "@/components/settings/email-automation-settings";
import { FollowUpSettings } from "@/components/settings/follow-up-settings";
import { ResumeProfileSettings } from "@/components/settings/resume-profile";
import { ThemeSelect } from "@/components/settings/theme-select";
import { requireUser } from "@/server/auth/session";
import { fitLlmConfig } from "@/server/env";
import { getResumeProfile } from "@/server/services/fit";
import {
  getAutoTrackSupportedSites,
  getEmailAutomation,
  getFollowUpSettings,
} from "@/server/services/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [followUp, autoTrack, automation, resume] = await Promise.all([
    getFollowUpSettings(user.id),
    getAutoTrackSupportedSites(user.id),
    getEmailAutomation(user.id),
    getResumeProfile(user.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Manage your account and preferences."
      />

      <section className="rounded-xl border bg-card">
        <div className="space-y-0.5 border-b p-4">
          <h2 className="font-semibold">Account</h2>
          <p className="text-muted-foreground">
            {user.isDemo
              ? "You're in a temporary demo workspace. It has no account details and is deleted when the demo ends."
              : "The details you signed up with."}
          </p>
        </div>
        <dl className="divide-y">
          <div className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">Name</dt>
            <dd>{user.name ?? "—"}</dd>
          </div>
          <div className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">Email</dt>
            <dd>{user.email ?? "—"}</dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="resume-heading"
        className="rounded-xl border bg-card"
      >
        <div className="space-y-0.5 border-b p-4">
          <h2 id="resume-heading" className="font-semibold">
            Resume
          </h2>
          <p className="text-muted-foreground">
            Callback scores how well each job fits you: skills, seniority,
            industry, and location and pay.
          </p>
        </div>
        <ResumeProfileSettings
          record={resume}
          isDemo={user.isDemo}
          available={fitLlmConfig() !== null}
        />
      </section>

      <section className="rounded-xl border bg-card">
        <div className="space-y-0.5 border-b p-4">
          <h2 className="font-semibold">Follow-up reminders</h2>
          <p className="text-muted-foreground">
            Get a notification when an application goes quiet.
          </p>
        </div>
        <FollowUpSettings initial={followUp} />
      </section>

      <section className="rounded-xl border bg-card">
        <div className="space-y-0.5 border-b p-4">
          <h2 className="font-semibold">Updates from email</h2>
          <p className="text-muted-foreground">
            What Callback may change on its own when it reads your job email.
            Offers and rejections found only by the language model are always
            asked about.
          </p>
        </div>
        <EmailAutomationSettings initial={automation} />
      </section>

      <section className="rounded-xl border bg-card">
        <div className="space-y-0.5 border-b p-4">
          <h2 className="font-semibold">Browser extension</h2>
          <p className="text-muted-foreground">
            How the Callback extension records applications.
          </p>
        </div>
        <AutoTrackSetting initial={autoTrack} />
      </section>

      <section className="rounded-xl border bg-card">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <h2 className="font-semibold">Appearance</h2>
            <p className="text-muted-foreground">
              Choose how Callback looks on this device.
            </p>
          </div>
          <ThemeSelect />
        </div>
      </section>

      <section className="rounded-xl border bg-card">
        <div className="space-y-0.5 border-b p-4">
          <h2 className="font-semibold">Your data</h2>
          <p className="text-muted-foreground">
            Take it with you, or delete it.
          </p>
        </div>
        <DataControls canDeleteAccount={!user.isDemo} />
      </section>
    </div>
  );
}
