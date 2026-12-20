// Icons from the Hugeicons library (the same set as the TopTierPrep front-end). Used only where they add
// meaning: warnings, links and the menu. Icons are decoration: the text next to them carries
// the meaning (spec 3.2), so they are hidden from screen readers.
import {
  Alert02Icon, ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Calendar03Icon, Cancel01Icon,
  CheckmarkCircle02Icon, Coins01Icon, FilterHorizontalIcon, FilterResetIcon,
  Globe02Icon, HelpCircleIcon, Home01Icon, HourglassIcon, InformationCircleIcon, Location01Icon, Mortarboard02Icon, MoreHorizontalCircle01Icon, PencilEdit02Icon,
  Route01Icon, Search01Icon, Settings01Icon, Target02Icon, Tick02Icon, UniversityIcon,
  // AI advisor and profile report
  CheckListIcon, MessageQuestionIcon, AiChat02Icon, ArrowUp02Icon, Clock01Icon, Delete02Icon, Moon02Icon, RefreshIcon, SparklesIcon, Sun01Icon, TaskAdd01Icon, UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

export const icons = {
  verified: CheckmarkCircle02Icon,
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
  // A still hourglass, not a spinning loader (user rule: no moving animations). The button text says what is happening.
  working: HourglassIcon,
  refresh: RefreshIcon,
  aiOpinion: SparklesIcon,
  addTask: TaskAdd01Icon,
  profile: UserCircleIcon,
  account: Settings01Icon,
  more: MoreHorizontalCircle01Icon,
  roadmap: CheckListIcon,
  interview: MessageQuestionIcon,
  edit: PencilEdit02Icon,
  sun: Sun01Icon,
  moon: Moon02Icon,
  history: Clock01Icon,
  trash: Delete02Icon,
} satisfies Record<string, IconSvgElement>;

export function Icon({ icon, size = 16, className = "" }: { icon: IconSvgElement; size?: number; className?: string }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} aria-hidden="true" className={`inline-block shrink-0 align-[-0.15em] ${className}`} />;
}
