import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    // Usually shown inside the app shell, so it doesn't fill the screen.
    <div className="flex flex-col items-start gap-4 rounded-md bg-card px-4 py-6 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
        <p className="text-muted-foreground">
          This page doesn&apos;t exist or has moved.
        </p>
      </div>
      <Button asChild>
        <Link href="/">Go to Callback</Link>
      </Button>
    </div>
  );
}
