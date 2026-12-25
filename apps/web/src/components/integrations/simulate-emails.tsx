"use client";

import { ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { simulateEmailAction } from "@/app/(app)/integrations/actions";
import { Button } from "@/components/ui/button";
import type { DemoEmail } from "@/server/demo/emails";

export type SimulatedEmail = Pick<
  DemoEmail,
  "id" | "fromName" | "subject" | "body" | "expect"
>;

/**
 * Demo only: a sample inbox whose emails go through the same pipeline as
 * Gmail sync, so visitors see what Callback does with each kind of email.
 */
export function SimulateEmails({
  emails,
}: {
  emails: readonly SimulatedEmail[];
}) {
  return (
    <ul className="divide-y border-t">
      {emails.map((email) => (
        <EmailRow key={email.id} email={email} />
      ))}
    </ul>
  );
}

function EmailRow({ email }: { email: SimulatedEmail }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function deliver() {
    startTransition(async () => {
      const result = await simulateEmailAction(email.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { href } = result;
      toast.success(result.message, {
        action: href
          ? {
              label: href === "/review" ? "Review" : "Open",
              onClick: () => router.push(href),
            }
          : undefined,
        duration: 8000,
      });
    });
  }

  return (
    <li className="flex items-start gap-3 py-2.5">
      <details className="group/email min-w-0 flex-1">
        <summary className="flex cursor-pointer list-none gap-1.5 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <ChevronRight
            className="mt-1 size-3.5 shrink-0 text-muted-foreground transition-transform group-open/email:rotate-90"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="block">
              <span className="font-medium">{email.fromName}</span>{" "}
              {email.subject}
            </span>
            <span className="block text-muted-foreground">{email.expect}</span>
          </span>
        </summary>
        <div className="mt-2 ml-5 max-w-prose border-l-2 pl-3 whitespace-pre-line">
          {email.body}
        </div>
      </details>
      <Button variant="outline" size="sm" disabled={pending} onClick={deliver}>
        {pending ? "Reading…" : "Deliver"}
      </Button>
    </li>
  );
}
