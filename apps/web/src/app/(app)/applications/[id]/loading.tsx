import { ApplicationDetailSkeleton } from "@/components/applications/application-detail-skeleton";

export default function ApplicationLoading() {
  return (
    <div className="mx-auto mt-8 w-full max-w-6xl rounded-md bg-card px-4 pt-4 pb-2 sm:px-6 sm:pt-5">
      <ApplicationDetailSkeleton />
    </div>
  );
}
