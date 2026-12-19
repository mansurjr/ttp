// The blue brand side of the sign-in pages (TopTierPrep design system: auth brand panel).
// Official mark and colors only (spec 3.2): flat brand blue, no heavy gradients, one static 3D key.
import { Art } from "@/components/ui/art";
import { authText as a } from "@/content/auth";

export function AuthBrandPanel() {
  return (
    <aside className="flex flex-col gap-6 overflow-hidden rounded-[10px] bg-blue p-6 text-white sm:p-8 lg:justify-between lg:gap-10 lg:p-10">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark (same as the header) */}
        <img src="/brand/toptier-mark.svg" alt="" width={44} height={44} className="size-10 rounded-[10px] ring-1 ring-white/30 sm:size-11" />
        <span className="font-display text-lg font-semibold tracking-tight">{a.brand.eyebrow}</span>
      </div>

      {/* Phone: the key sits next to the headline. Laptop: the headline, then a large key in the bottom-right corner. */}
      <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-stretch lg:gap-8">
        <p className="max-w-md min-w-0 font-display text-3xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
          {a.brand.headline}
        </p>
        <Art name="key" size="custom" sizes="(min-width: 1024px) 200px, 96px" eager className="-my-2 size-24 lg:my-0 lg:size-50 lg:self-end" />
      </div>
    </aside>
  );
}
