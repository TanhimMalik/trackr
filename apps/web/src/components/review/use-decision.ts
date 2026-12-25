"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import type { ApplicationFormState } from "@/app/(app)/applications/actions";

/**
 * Settles one item. It then leaves the list, so the keyboard moves on to the
 * question after it, the one before at the end, or the page once none is left.
 */
export function useDecision(
  onFieldErrors?: (errors: Record<string, string>) => void,
) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [pending, startTransition] = useTransition();

  function decide(action: () => Promise<ApplicationFormState>) {
    startTransition(async () => {
      const result = await action();
      if (result?.ok) {
        const item = heading.current?.closest("li");
        const next = item?.nextElementSibling ?? item?.previousElementSibling;
        (
          next?.querySelector("h2") ?? document.getElementById("content")
        )?.focus({ preventScroll: true });
        toast.success(result.message);
      } else if (result?.fieldErrors && onFieldErrors) {
        onFieldErrors(result.fieldErrors);
      } else {
        toast.error(result?.error ?? "Something went wrong. Try again.");
      }
    });
  }

  return { heading, pending, decide };
}
