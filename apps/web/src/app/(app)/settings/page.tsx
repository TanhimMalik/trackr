import type { Metadata } from "next";
import Link from "next/link";
import { SettingRow } from "@/components/forms/setting-row";
import { PageHeader } from "@/components/layout/page-header";
import { PageSection, PageSections } from "@/components/layout/page-section";
import { AssessmentReminderSetting } from "@/components/settings/assessment-reminder-setting";
import { DeleteControls } from "@/components/settings/data-controls";
import { FollowUpSettings } from "@/components/settings/follow-up-settings";
import { ResumeProfileSettings } from "@/components/settings/resume-profile";
import { ThemeSelect } from "@/components/settings/theme-select";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/server/auth/session";
import { fitLlmConfig } from "@/server/env";
import { getResumeProfile } from "@/server/services/fit";
import {
  getAssessmentReminders,
  getFollowUpSettings,
} from "@/server/services/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [followUp, assessments, resume] = await Promise.all([
    getFollowUpSettings(user.id),
    getAssessmentReminders(user),
    getResumeProfile(user.id),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Settings"
        description={
          <>
            Gmail and the browser extension have theirs on{" "}
            <Link href="/integrations" className="link">
              Integrations
            </Link>
            .
          </>
        }
      />

      <PageSections>
        <PageSection
          id="resume"
          title="Resume"
          description={
            <p>
              Callback scores how well each job fits you: skills, seniority,
              industry, and location and pay.
            </p>
          }
        >
          <ResumeProfileSettings
            record={resume}
            isDemo={user.isDemo}
            available={fitLlmConfig() !== null}
          />
        </PageSection>

        <PageSection
          id="follow-ups"
          title="Follow-ups"
          description={
            <p>Get a notification when an application goes quiet.</p>
          }
        >
          <FollowUpSettings initial={followUp} />
        </PageSection>

        {assessments && user.email && (
          <PageSection
            id="assessments"
            title="Assessments"
            description={<p>Get a reminder while there is still time.</p>}
          >
            <AssessmentReminderSetting
              initial={assessments.enabled}
              email={user.email}
            />
          </PageSection>
        )}

        <PageSection id="appearance" title="Appearance">
          <SettingRow label="Theme" description="On this device.">
            <ThemeSelect />
          </SettingRow>
        </PageSection>

        <PageSection
          id="account"
          title="Account"
          description={
            <p>
              {user.isDemo
                ? "This is a temporary demo workspace, deleted when the demo ends."
                : "The details you signed up with, and everything Callback keeps."}
            </p>
          }
        >
          {!user.isDemo && (
            <>
              {user.name && <SettingRow label="Name">{user.name}</SettingRow>}
              <SettingRow label="Email">
                <span className="[overflow-wrap:anywhere]">{user.email}</span>
              </SettingRow>
            </>
          )}
          <SettingRow
            label="Export your data"
            description="Everything Callback keeps about you, as a JSON file. Access tokens and other secrets are left out."
          >
            <Button variant="outline" asChild>
              {/* A plain download: the route sends the file. */}
              <a href="/api/account/export" download>
                Export
              </a>
            </Button>
          </SettingRow>
        </PageSection>

        <PageSection
          id="delete"
          title="Delete data"
          description={
            <p>This can&apos;t be undone. Export first if unsure.</p>
          }
        >
          <DeleteControls canDeleteAccount={!user.isDemo} />
        </PageSection>
      </PageSections>
    </div>
  );
}
