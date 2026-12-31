import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/layout/logo";
import { PageSection, PageSections } from "@/components/layout/page-section";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Callback keeps, who else sees it and how to delete it.",
};

function Text({ children }: { children: React.ReactNode }) {
  return <div className="max-w-prose space-y-3">{children}</div>;
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 pb-16 md:px-6">
      <header className="flex h-16 items-center">
        <Link
          href="/"
          className="flex w-fit items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <LogoMark />
          <span className="text-base font-semibold tracking-tight">
            Callback
          </span>
        </Link>
      </header>

      <main className="flex flex-col gap-5 pt-4">
        <div className="max-w-prose space-y-1">
          <h1 className="text-2xl font-semibold">Privacy</h1>
          <p>
            Callback is a personal project for tracking job applications. This
            page says what it keeps, who else sees it and how to delete it.
          </p>
          <p className="text-muted-foreground">
            Last updated December 31, 2026.
          </p>
        </div>

        <PageSections>
          <PageSection id="account" title="Your account and applications">
            <Text>
              <p>
                Callback keeps your email address, your name if you give one,
                and what you add or change: applications, notes, contacts and
                interviews.
              </p>
              <p>
                If you add a resume, the PDF is read once and not kept. Callback
                keeps its file name and what was read from it, such as your
                skills, experience and education. If you name the resumes you
                send, it keeps the names and which applications each went to.
              </p>
              <p>
                If you can get assessment reminders by email, it also keeps your
                time zone, so the times in them are right.
              </p>
              <p>
                Cookies are used only to keep you signed in and to connect
                Gmail. There are no ads and no analytics.
              </p>
            </Text>
          </PageSection>

          <PageSection id="gmail" title="Gmail">
            <Text>
              <p>
                Connecting Gmail is optional and read-only. Callback can&apos;t
                use it to send, change or delete email.
              </p>
              <p>
                It reads the last 90 days when you connect, then new email. It
                looks at the sender, subject and short preview first, and opens
                only the ones that look like news about a job application.
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="font-semibold">Job email:</strong> it keeps
                  the sender, subject, date, Gmail&apos;s short preview and what
                  it found, such as the company, the role, an assessment&apos;s
                  due date, a recruiter&apos;s name and address, and the
                  sentence behind an update.
                </li>
                <li>
                  <strong className="font-semibold">Everything else:</strong> it
                  keeps only the email&apos;s Gmail ids and date, so it
                  isn&apos;t read twice.
                </li>
              </ul>
              <p>
                The full text of an email is never stored. The keys that give
                Callback access to Gmail are encrypted.
              </p>
              <p>
                Callback&apos;s use and transfer of information received from
                Google APIs adheres to the{" "}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  className="link"
                >
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements.
              </p>
            </Text>
          </PageSection>

          <PageSection id="extension" title="Browser extension">
            <Text>
              <p>
                On Greenhouse, Lever and Ashby job pages, the extension notes
                the posting and records it when you apply. On other pages it
                reads the posting only when you open the extension.
              </p>
              <p>
                Comparing your open tabs needs a separate permission, which you
                can take back in the extension. Your browsing history is never
                collected.
              </p>
            </Text>
          </PageSection>

          <PageSection id="sharing" title="Who else sees it">
            <Text>
              <p>
                Your data is never sold or used for advertising, and Callback
                doesn&apos;t train AI models with it. These services process it
                so Callback can work:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="font-semibold">Supabase</strong> stores the
                  database and handles sign-in, including your password.
                </li>
                <li>
                  <strong className="font-semibold">Vercel</strong> runs the
                  site.
                </li>
                <li>
                  <strong className="font-semibold">Anthropic</strong> provides
                  Claude, which reads job email that Callback&apos;s own rules
                  can&apos;t settle: the sender, subject, date and up to 4,000
                  characters of the text. It also reads your resume and compares
                  job postings with it.
                </li>
                <li>
                  <strong className="font-semibold">Resend</strong> sends
                  assessment reminders, for accounts that can get them. It gets
                  your email address, the company, the role and the due date.
                </li>
                <li>
                  <strong className="font-semibold">Google</strong> provides
                  company logos. It gets the company&apos;s web address and
                  nothing about you.
                </li>
              </ul>
            </Text>
          </PageSection>

          <PageSection id="deleting" title="Keeping and deleting">
            <Text>
              <p>
                Callback keeps your data until you delete it. In Settings you
                can export everything, delete only the email data, or delete
                your account and everything in it.
              </p>
              <p>
                Disconnecting Gmail, or deleting your account, ends
                Callback&apos;s access at Google. You can also end it from{" "}
                <a
                  href="https://myaccount.google.com/connections"
                  className="link"
                >
                  your Google account
                </a>
                .
              </p>
              <p>
                A demo workspace is deleted when you end it. Abandoned ones are
                cleared after 48 hours, the next time anyone starts a demo.
              </p>
            </Text>
          </PageSection>

          <PageSection id="questions" title="Questions">
            <Text>
              <p>
                Ask in{" "}
                <a
                  href="https://github.com/TanhimMalik/trackr/issues"
                  className="link"
                >
                  an issue on GitHub
                </a>
                . Issues are public, so leave out anything personal.
              </p>
            </Text>
          </PageSection>
        </PageSections>
      </main>
    </div>
  );
}
