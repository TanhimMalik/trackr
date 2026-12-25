"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Shown inside the app shell when a page fails to load. */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("page_failed", { digest: error.digest });
  }, [error.digest]);

  return (
    <div className="flex flex-col items-start gap-4 rounded-md bg-card px-4 py-6 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">
          This page couldn&apos;t load
        </h1>
        <p className="max-w-prose text-muted-foreground">
          Try again. If it keeps happening, come back in a few minutes.
          {error.digest && ` Reference: ${error.digest}`}
        </p>
      </div>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href="/overview">Go to Overview</Link>
        </Button>
      </div>
    </div>
  );
}
