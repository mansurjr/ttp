// Decorative 3D art (src/config/art.ts). Decoration only: alt="" and aria-hidden, no pointer events, and it never
// sits under numbers or text. The art is static: no float, no entrance motion, no hover tilt (user rule: no moving
// animations). The box keeps its size before the image loads, so nothing shifts.
//
// <Art name="target" />                         96 px (lg, the default)
// <Art name="road" size="header" eager />       page-header art: 80 / 112 / 128 px, loads at once
// <Art name="key" size="md" />                  72 px
// <Art name="greeting" size="custom" sizes="(min-width: 640px) 352px, 128px" className="h-28 w-32" />
//
// Sizes: xs 40, sm 56, md 72, lg 96, xl 112, header 80/112/128, custom (the box comes from className; `sizes` required).
// eager: loading="eager" for art above the fold (Next 16: not the deprecated `priority`). No `quality` prop: only 75
// is allowed. className sets the box (position, margins, a custom size, `hidden sm:block`); imgClassName the image
// (for example object-right-bottom in a wide box).
//
// Page motion (globals.css): there is none to add. The only animation utility is `motion-safe:animate-fade-in`
// (opacity, 200 ms) for something that appears after a click. Do not use translate, scale or rotate animations,
// hover lifts or staggered entrances.
import Image from "next/image";
import { ART, type ArtName } from "@/config/art";

const SIZES = {
  xs: { box: "size-10", sizes: "40px" },
  sm: { box: "size-14", sizes: "56px" },
  md: { box: "size-18", sizes: "72px" },
  lg: { box: "size-24", sizes: "96px" },
  xl: { box: "size-28", sizes: "112px" },
  header: { box: "size-20 sm:size-28 lg:size-32", sizes: "(min-width: 1024px) 128px, (min-width: 640px) 112px, 80px" },
} as const;

type ArtProps = {
  name: ArtName;
  /** Above the fold: load at once (also fixes the "LCP image is lazy" warning). */
  eager?: boolean;
  /** Classes for the box: position, margins, a custom size, `hidden sm:block`. */
  className?: string;
  /** Classes for the image, for example object-right-bottom in a wide box. */
  imgClassName?: string;
} & ({ size?: keyof typeof SIZES; sizes?: never } | { size: "custom"; sizes: string });

// The box is a block unless the caller sets its own display (for example `hidden sm:block`).
const OWN_DISPLAY = /(^|\s)(hidden|block|inline-block|flex|inline-flex|grid)(\s|$)/;

export function Art({ name, size = "lg", sizes, eager = false, className = "", imgClassName = "" }: ArtProps) {
  const asset = ART[name];
  const preset = size === "custom" ? null : SIZES[size];
  const box = [
    "pointer-events-none shrink-0 select-none",
    OWN_DISPLAY.test(className) ? "" : "block",
    preset?.box ?? "",
    className,
  ].filter(Boolean).join(" ");

  return (
    <span aria-hidden="true" className={box}>
      <Image
        src={asset.src}
        alt=""
        width={asset.width}
        height={asset.height}
        sizes={preset?.sizes ?? sizes}
        loading={eager ? "eager" : "lazy"}
        draggable={false}
        className={`size-full object-contain ${imgClassName}`}
      />
    </span>
  );
}
