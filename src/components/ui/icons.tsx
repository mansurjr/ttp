// Icons from the Hugeicons library (the same set as the TopTierPrep front-end). Used only where they add
// meaning: source labels, warnings, links and the menu. Icons are decoration: the text next to them carries
// the meaning (spec 3.2), so they are hidden from screen readers.
import {
  Alert02Icon, ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Calendar03Icon, Cancel01Icon,
  CheckmarkCircle02Icon, Clock01Icon, Coins01Icon, FilterHorizontalIcon, FilterResetIcon,
  Globe02Icon, HelpCircleIcon, Home01Icon, HourglassIcon, InformationCircleIcon, Location01Icon, Mortarboard02Icon, PencilEdit02Icon,
  Route01Icon, Search01Icon, Target02Icon, Tick02Icon, UniversityIcon,
  // AI advisor and profile report
  AiChat02Icon, Analytics01Icon, ArrowUp02Icon, Loading03Icon, RefreshIcon, SparklesIcon, TaskAdd01Icon, UserCircleIcon,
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
  search: Search01Icon,
  close: Cancel01Icon,
  location: Location01Icon,
  filter: FilterHorizontalIcon,
  resetFilters: FilterResetIcon,
  closingSoon: HourglassIcon,
  funding: Coins01Icon,
  testOptional: PencilEdit02Icon,
  website: Globe02Icon,
  fit: Mortarboard02Icon,
  info: InformationCircleIcon,
  calendar: Calendar03Icon,
  advisor: AiChat02Icon,
  send: ArrowUp02Icon,
  working: Loading03Icon,
  refresh: RefreshIcon,
  aiOpinion: SparklesIcon,
  addTask: TaskAdd01Icon,
  profile: UserCircleIcon,
  insights: Analytics01Icon,
  edit: PencilEdit02Icon,
} satisfies Record<string, IconSvgElement>;

export function Icon({ icon, size = 16, className = "" }: { icon: IconSvgElement; size?: number; className?: string }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} aria-hidden="true" className={`inline-block shrink-0 align-[-0.15em] ${className}`} />;
}
