// Loading state for Home (spec 3.3): a still skeleton in the same shape as the page (shared theme, no moving shine).
import { Skeleton, SkeletonTheme } from "@/components/ui/skeleton";

export function HomeSkeleton() {
  return (
    <SkeletonTheme>
      <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Same box as the greeting card, with the art space reserved (a strip on phones, the right side from sm). */}
        <div className="relative flex flex-col rounded-3xl border border-line/70 bg-linear-to-br from-info-soft via-card to-blue/10 px-6 pb-8 pt-5 shadow-sm sm:min-h-56 sm:justify-center sm:px-10 sm:py-10 lg:col-start-1 lg:row-start-1">
          <span className="-mr-3 -mt-2 mb-1 ml-auto block h-28 w-32 sm:hidden" />
          <div className="sm:max-w-[56%]">
            <Skeleton height={40} width="80%" containerClassName="block" />
            <div className="mt-6 flex flex-wrap gap-4">
              <Skeleton height={44} width={150} borderRadius={999} />
              <Skeleton height={44} width={140} borderRadius={999} />
            </div>
          </div>
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <Skeleton height={26} width={120} containerClassName="block" />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} height={240} borderRadius={24} containerClassName="block" />)}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-card p-6 shadow-sm lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="-my-2 block size-14" />
              <Skeleton height={24} width={140} />
            </div>
            <Skeleton height={18} width={36} />
          </div>
          <Skeleton height={6} borderRadius={999} containerClassName="mt-3 block" />
          <div className="mt-4 space-y-5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton circle height={24} width={24} />
                <Skeleton height={14} containerClassName="flex-1" />
                <Skeleton height={26} width={56} borderRadius={999} />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-start-1 lg:row-start-3">
          <div className="flex items-center gap-3">
            <span className="-my-2 block size-14" />
            <Skeleton height={26} width={130} />
          </div>
          <div className="mt-4 divide-y divide-line rounded-3xl border border-line bg-card shadow-sm">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                <Skeleton height={56} width={56} borderRadius={16} />
                <div className="min-w-0 flex-1">
                  <Skeleton height={16} width="55%" containerClassName="block" />
                  <Skeleton height={14} width="40%" containerClassName="mt-2 block" />
                </div>
                <Skeleton height={16} width={80} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonTheme>
  );
}
