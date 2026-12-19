// The blue brand side of the sign-in pages (TopTierPrep design system: auth brand panel).
// Official mark and colors only (spec 3.2): flat brand blue, thin white lines, no heavy gradients.
import { Icon, icons } from "@/components/ui/icons";
import { authText as a } from "@/content/auth";

export function AuthBrandPanel() {
  return (
    <aside className="relative isolate flex flex-col gap-6 overflow-hidden rounded-[10px] bg-blue p-6 text-white sm:p-8 lg:justify-between lg:gap-10 lg:p-10">
      {/* Quiet outline squares in the corner: decoration only. */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 -z-10 hidden sm:block">
        <div className="size-72 rounded-[28px] border border-white/15 p-8">
          <div className="size-full rounded-[22px] border border-white/15 p-8">
            <div className="size-full rounded-[16px] border border-white/20" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark (same as the header) */}
        <img src="/brand/toptier-mark.svg" alt="" width={44} height={44} className="size-10 rounded-[10px] ring-1 ring-white/30 sm:size-11" />
        <span className="font-display text-lg font-semibold tracking-tight">{a.brand.eyebrow}</span>
      </div>

      <p className="max-w-md font-display text-3xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
        {a.brand.headline}
      </p>

      <ul className="hidden max-w-md flex-col gap-3 text-sm leading-6 text-white/90 sm:flex">
        {a.brand.points.map((point) => (
          <li key={point} className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-white/35">
              <Icon icon={icons.done} size={13} />
            </span>
            {point}
          </li>
        ))}
      </ul>
    </aside>
  );
}
