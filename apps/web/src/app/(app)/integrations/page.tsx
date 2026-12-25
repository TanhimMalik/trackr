import type { Metadata } from "next";
import { ConnectedBrowsers } from "@/components/integrations/connected-browsers";
import {
  GmailConnection,
  type GmailConnectionState,
} from "@/components/integrations/gmail-connection";
import { SimulateCaptures } from "@/components/integrations/simulate-captures";
import { SimulateEmails } from "@/components/integrations/simulate-emails";
import { SimulateTriage } from "@/components/integrations/simulate-triage";
import { PageHeader } from "@/components/layout/page-header";
import {
  PageSection,
  PageSections,
  SubSection,
} from "@/components/layout/page-section";
import { AutoTrackSetting } from "@/components/settings/auto-track-setting";
import { EmailAutomationSettings } from "@/components/settings/email-automation-settings";
import { gmailState } from "@/lib/gmail-state";
import { EXTENSION_INSTALL_URL } from "@/lib/integrations";
import { requireUser } from "@/server/auth/session";
import { DEMO_CAPTURES } from "@/server/demo/captures";
import { DEMO_EMAILS } from "@/server/demo/emails";
import { DEMO_TABS } from "@/server/demo/tabs";
import { googleOAuthConfig } from "@/server/env";
import { demoTriage } from "@/server/services/demo-triage";
import { countLlmRetries } from "@/server/services/email-llm-retry";
import { listConnectedBrowsers } from "@/server/services/extension-auth";
import { getGmailConnection } from "@/server/services/gmail-connection";
import {
  getAutoTrackSupportedSites,
  getEmailAutomation,
} from "@/server/services/settings";

export const metadata: Metadata = { title: "Integrations" };

export default async function IntegrationsPage({
  searchParams,
}: PageProps<"/integrations">) {
  const user = await requireUser();
  const [browsers, gmail, modelRetries, triage, automation, autoTrack, params] =
    await Promise.all([
      listConnectedBrowsers(user.id),
      getGmailConnection(user.id),
      user.isDemo ? 0 : countLlmRetries(user.id),
      user.isDemo ? demoTriage(user.id) : [],
      getEmailAutomation(user.id),
      getAutoTrackSupportedSites(user.id),
      searchParams,
    ]);
  const connection: GmailConnectionState = !googleOAuthConfig()
    ? { kind: "unavailable" }
    : user.isDemo
      ? { kind: "demo" }
      : {
          kind: "account",
          status: gmail?.status ?? null,
          email: gmail?.email ?? null,
          connectedAt: gmail?.connectedAt ?? null,
          lastSyncedAt: gmail?.lastSyncedAt ?? null,
          lastErrorCode: gmail?.lastErrorCode ?? null,
          late: gmailState(gmail) === "not-syncing",
          modelRetries,
        };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Integrations"
        description={
          user.isDemo
            ? "Try each one with sample data. It goes through the real pipeline and changes only this demo; Reset data puts it back."
            : undefined
        }
      />

      <PageSections>
        <PageSection
          id="gmail"
          title="Gmail"
          description={
            <>
              <p>
                Reads confirmations, interview invites and rejections, and
                updates your applications.
              </p>
              <p>
                Access is read-only. For job email, Callback keeps the sender,
                subject, Gmail&apos;s short preview and what it found, never the
                full message. For other email it keeps only an id.
              </p>
            </>
          }
        >
          <GmailConnection
            state={connection}
            result={typeof params.gmail === "string" ? params.gmail : null}
          />
          {user.isDemo && (
            <SubSection
              title="Sample inbox"
              description="Deliver an email, and Callback decides whether it's about a job, what happened, and which application it belongs to."
            >
              <SimulateEmails
                emails={DEMO_EMAILS.map(
                  ({ id, fromName, subject, body, expect }) => ({
                    id,
                    fromName,
                    subject,
                    body,
                    expect,
                  }),
                )}
              />
            </SubSection>
          )}
          <SubSection
            title="What it may change"
            description="Offers and rejections found only by the language model are always asked about."
          >
            <EmailAutomationSettings initial={automation} />
          </SubSection>
        </PageSection>

        <PageSection
          id="extension"
          title="Browser extension"
          description={
            <>
              <p>
                Adds applications as you submit them on Greenhouse, Lever and
                Ashby. It only runs on those sites and sends nothing until you
                apply.
              </p>
              {browsers.length > 0 && (
                <p>
                  <a
                    href={EXTENSION_INSTALL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link"
                  >
                    Install it in another browser
                  </a>
                </p>
              )}
            </>
          }
        >
          <ConnectedBrowsers browsers={browsers} />
          {user.isDemo && (
            <>
              <SubSection
                title="Sample applications"
                description="Send one the way the extension would, with the same matching and duplicate checks."
              >
                <SimulateCaptures
                  captures={DEMO_CAPTURES.map(({ id, title, description }) => ({
                    id,
                    title,
                    description,
                  }))}
                />
              </SubSection>
              <SubSection
                title="Tab triage"
                description="Too many job tabs open? The extension scores every posting in a window against your resume, saves the best and closes the rest. This is a pretend window."
              >
                <SimulateTriage
                  tabs={DEMO_TABS.map(({ id, title, site }) => ({
                    id,
                    title,
                    site,
                  }))}
                  items={triage.map((item) => ({
                    ...item,
                    fit: { score: item.fit.score, summary: item.fit.summary },
                  }))}
                />
              </SubSection>
            </>
          )}
          <SubSection title="What it adds">
            <AutoTrackSetting initial={autoTrack} />
          </SubSection>
        </PageSection>
      </PageSections>
    </div>
  );
}
