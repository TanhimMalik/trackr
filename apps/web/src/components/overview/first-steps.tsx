import Link from "next/link";
import { AddApplicationButton } from "@/components/applications/application-dialogs";
import { Button } from "@/components/ui/button";
import { EXTENSION_INSTALL_URL, GMAIL_CONNECT_HREF } from "@/lib/integrations";
import { cn } from "@/lib/utils";
import { SectionCard } from "./section-card";

type Step = {
  title: string;
  description: string;
  done: boolean;
  action: React.ReactNode;
};

/**
 * What a new account can set up, drawn as the start of a timeline: a step's
 * dot fills in once it's done.
 */
export function FirstSteps({
  gmail,
  extension,
  resume,
}: {
  /** Whether each is set up; null when this site doesn't offer it. */
  gmail: boolean | null;
  extension: boolean;
  resume: boolean | null;
}) {
  const steps: Step[] = [
    ...(gmail === null
      ? []
      : [
          {
            title: gmail ? "Gmail is connected" : "Connect Gmail",
            description: gmail
              ? "Sync now on Integrations reads your last 90 days of job email."
              : "Callback finds the applications you sent in the last 90 days and keeps them up to date. Read-only.",
            done: gmail,
            action: gmail ? (
              <Link href="/integrations">Open Integrations</Link>
            ) : (
              // A full navigation: the route redirects to Google.
              <a href={GMAIL_CONNECT_HREF}>Connect Gmail</a>
            ),
          },
        ]),
    {
      title: extension
        ? "The browser extension is connected"
        : "Add the browser extension",
      description:
        "Records applications as you submit them on Greenhouse, Lever and Ashby.",
      done: extension,
      action: extension ? null : (
        <a
          href={EXTENSION_INSTALL_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          How to install it
        </a>
      ),
    },
    ...(resume === null
      ? []
      : [
          {
            title: resume ? "Your resume is read" : "Upload your resume",
            description: "Scores how well each job fits you.",
            done: resume,
            action: resume ? null : (
              <Link href="/settings">Upload it in Settings</Link>
            ),
          },
        ]),
  ];
  const next = steps.findIndex((step) => !step.done);

  return (
    <SectionCard id="first-steps" title="Get started">
      <ol className="border-t pt-4">
        {steps.map(({ title, description, done, action }, index) => (
          <li
            key={title}
            className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3"
          >
            <span aria-hidden="true" className="relative">
              {index < steps.length - 1 && (
                <span
                  className={cn(
                    "absolute top-2.5 -bottom-2.5 left-1/2 -translate-x-1/2",
                    done ? "w-[5px] bg-foreground" : "w-[3px] bg-border",
                  )}
                />
              )}
              <span
                className={cn(
                  "absolute top-2.5 left-1/2 size-[15px] -translate-1/2 rounded-full border-2 border-card",
                  done
                    ? "bg-foreground"
                    : "bg-card shadow-[inset_0_0_0_2px_var(--status-interview)]",
                )}
              />
            </span>
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 pb-6">
              <div className="min-w-0 flex-1 basis-52 space-y-0.5">
                <h3 className="font-semibold">{title}</h3>
                <p className="max-w-prose text-muted-foreground">
                  {description}
                </p>
              </div>
              {action && (
                <Button
                  asChild
                  variant={index === next ? "default" : "outline"}
                >
                  {action}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4">
        <p className="text-muted-foreground">Rather do it by hand?</p>
        <AddApplicationButton variant="outline" />
      </div>
    </SectionCard>
  );
}
