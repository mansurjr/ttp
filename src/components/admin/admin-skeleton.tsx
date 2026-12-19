// The admin panel while its numbers load: still shapes in the same boxes (spec 3.3; user rule: no moving animations).
import { Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL, TILE } from "@/components/ui/surface";

export function AdminSkeleton() {
  return (
    <SkeletonTheme>
      <div aria-hidden="true" className="flex flex-col gap-6">
        <div className={PANEL}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className={TILE}>
                <Skeleton height={36} width={80} />
                <Skeleton height={16} width="70%" className="mt-2" />
              </div>
            ))}
          </div>
        </div>
        {[0, 1].map((i) => (
          <div key={i} className={PANEL}>
            <Skeleton height={24} width={200} />
            <Skeleton height={256} className="mt-4" />
          </div>
        ))}
      </div>
    </SkeletonTheme>
  );
}
