// Icons from the Hugeicons library (the same set as the TopTierPrep front-end). Used only where they add
// meaning: source labels, warnings, links and the menu. Icons are decoration: the text next to them carries
// the meaning (spec 3.2), so they are hidden from screen readers.
import {
  Alert02Icon, ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, CheckmarkCircle02Icon,
  Clock01Icon, HelpCircleIcon, Home01Icon, Route01Icon, Target02Icon, Tick02Icon, UniversityIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

export const icons = {
  verified: CheckmarkCircle02Icon,
  lastCycle: Clock01Icon,
  warning: Alert02Icon,
  unknown: HelpCircleIcon,
  next: ArrowRight01Icon,
  back: ArrowLeft01Icon,
  external: ArrowUpRight01Icon,
  expand: ArrowDown01Icon,
  done: Tick02Icon,
  home: Home01Icon,
  matches: Target02Icon,
  nextMove: Route01Icon,
  universities: UniversityIcon,
} satisfies Record<string, IconSvgElement>;

export function Icon({ icon, size = 16, className = "" }: { icon: IconSvgElement; size?: number; className?: string }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} aria-hidden="true" className={`inline-block shrink-0 align-[-0.15em] ${className}`} />;
}
