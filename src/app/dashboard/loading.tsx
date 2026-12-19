// Loading state for Home (spec 3.3): a skeleton in the same shape as the page.
import { HomeSkeleton } from "@/components/home/home-skeleton";
import { homeText } from "@/content/home";

export default function DashboardLoading() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">{homeText.loading}</p>
      <HomeSkeleton />
    </div>
  );
}
