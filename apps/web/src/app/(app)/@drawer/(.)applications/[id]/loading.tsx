import { ApplicationDrawer } from "@/components/applications/application-drawer";
import { ApplicationDetailSkeleton } from "@/components/applications/application-detail-skeleton";

export default function ApplicationDrawerLoading() {
  return (
    <ApplicationDrawer>
      <div className="pt-4 sm:pt-5">
        <ApplicationDetailSkeleton />
      </div>
    </ApplicationDrawer>
  );
}
