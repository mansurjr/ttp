// A university's logo in a soft tile, or its initials when we have no logo.
import { initials } from "./explorer/format";

const TILE = "flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-line";

export function UniversityLogo({ logo, name, size = 48 }: { logo: string | null; name: string; size?: number }) {
  if (!logo) {
    return (
      <span aria-hidden="true" style={{ width: size, height: size }} className={`${TILE} bg-page font-display text-base font-semibold text-navy`}>
        {initials(name)}
      </span>
    );
  }
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={`${TILE} p-1`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- logos come from many hosts; a plain lazy image is enough */}
      <img src={logo} alt="" loading="lazy" decoding="async" width={size} height={size} className="h-full w-full object-contain" />
    </span>
  );
}
