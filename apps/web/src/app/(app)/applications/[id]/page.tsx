import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationDetail } from "@/components/applications/application-detail";

export const metadata: Metadata = { title: "Application" };

/** The full page for an application, used for direct links and refreshes. */
export default async function ApplicationPage({
  params,
}: PageProps<"/applications/[id]">) {
  const { id } = await params;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-3">
      <Link
        href="/applications"
        className="inline-flex w-fit items-center gap-1.5 rounded-sm font-condensed font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Applications
      </Link>
      <div className="rounded-md bg-card px-4 pt-4 pb-2 sm:px-6 sm:pt-5">
        <ApplicationDetail applicationId={id} variant="page" />
      </div>
    </div>
  );
}
