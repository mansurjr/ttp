// Live AI status indicator ported from dsat_front TutorThinking:
// animated TopTierPrep mark (stem rises, top bar draws across, reverses), shimmering active status text,
// and subtle slide/fade transitions each time the advisor moves to a new step.
import { Icon, icons } from "@/components/ui/icons";
import { advisorText as a } from "@/content/advisor";

const MARK_VIEWBOX = "0 0 37.7356 34";
const MARK_BAR =
  "M37.7356 0V0.0392027C35.9088 0.128659 34.1227 0.372559 32.3897 0.757485C32.3687 0.761957 32.3479 0.766694 32.3272 0.77143C31.5927 0.935872 30.868 1.1261 30.1537 1.34053C30.0336 1.37658 29.9134 1.41341 29.794 1.45077C28.1752 1.95778 26.6119 2.59081 25.1156 3.33804C24.1886 3.80058 23.2877 4.30706 22.4152 4.85511C21.9671 5.13611 21.5269 5.4279 21.0946 5.73047C19.8689 6.58741 18.7063 7.52828 17.6153 8.54493C17.5324 8.62175 17.4501 8.69963 17.3684 8.77751C17.3413 8.80303 17.3142 8.82908 17.2874 8.85487C17.2548 8.88591 17.2221 8.91696 17.1901 8.94827C17.1101 9.02562 17.0304 9.1035 16.951 9.18165C16.9255 9.2069 16.8998 9.23216 16.8742 9.25768C16.8474 9.28452 16.8203 9.3111 16.7938 9.33793C16.7417 9.39003 16.6899 9.44265 16.6381 9.49501C16.6129 9.52053 16.5876 9.54579 16.5629 9.57157C16.5379 9.59709 16.5129 9.62261 16.4882 9.64813C16.4711 9.66524 16.4548 9.68234 16.4385 9.69944C16.3993 9.7397 16.3601 9.78048 16.3212 9.821C16.2965 9.84652 16.2723 9.87204 16.2481 9.89756C16.2158 9.93124 16.1837 9.96518 16.1519 9.99912C16.1114 10.0417 16.0714 10.0846 16.0312 10.1278C16.0109 10.1494 15.9909 10.1709 15.971 10.1925C15.9631 10.2004 15.9557 10.2086 15.9483 10.2167C15.9289 10.2378 15.9094 10.2588 15.89 10.2799C15.845 10.3288 15.8 10.3777 15.7556 10.4269C15.7288 10.4561 15.7022 10.4856 15.6759 10.5151C15.6236 10.5724 15.572 10.6298 15.5208 10.6877C15.5005 10.7106 15.4803 10.7329 15.4603 10.7558C15.4256 10.795 15.3911 10.834 15.3567 10.8734C15.3146 10.9213 15.2728 10.9695 15.231 11.0176C15.1878 11.0676 15.1445 11.1181 15.1013 11.1686C14.2243 12.194 13.4115 13.2759 12.6689 14.408V11.1686H9.84438L3.09879 11.146L0 11.1355V0H37.7356Z";
const MARK_STEM =
  "M37.7355 0.741455V11.1687H25.1155V34H12.678C12.6738 33.8258 14.2298 26.0808 16.9083 19.3171C16.9091 19.3147 16.9102 19.3123 16.9109 19.31C23.1635 2.48296 37.7355 0.741455 37.7355 0.741455Z";

function LogoLoader() {
  return (
    <span aria-hidden="true" className="relative block h-[18px] w-5 shrink-0">
      <svg viewBox={MARK_VIEWBOX} className="absolute inset-0 size-full fill-ink/15">
        <path d={MARK_BAR} />
        <path d={MARK_STEM} />
      </svg>
      <span className="tutor-logo-stem absolute inset-0">
        <svg viewBox={MARK_VIEWBOX} className="size-full fill-blue">
          <path d={MARK_STEM} />
        </svg>
      </span>
      <span className="tutor-logo-bar absolute inset-0">
        <svg viewBox={MARK_VIEWBOX} className="size-full fill-blue">
          <path d={MARK_BAR} />
        </svg>
      </span>
    </span>
  );
}

export function StepList({ steps, working }: { steps: string[]; working: boolean }) {
  const shown = working && !steps.length ? [a.steps.start] : steps;
  if (!shown.length) return null;
  const active = working ? shown[shown.length - 1] : null;
  const done = working ? shown.slice(0, -1) : shown;

  return (
    <div className="space-y-2" aria-label={a.steps.title} aria-live="polite">
      {active ? (
        <div role="status" className="flex h-6 w-fit items-center gap-2.5">
          <LogoLoader />
          <span key={active} className="tutor-step-enter inline-block">
            <span className="tutor-thinking-label text-[13px] font-medium">{active}</span>
          </span>
        </div>
      ) : null}
      {done.length ? (
        <ol className="flex flex-wrap gap-x-3 gap-y-1">
          {done.map((step, n) => (
            <li key={`${n}-${step}`} className="tutor-step-enter inline-flex items-center gap-1.5 text-xs text-muted">
              <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok">
                <Icon icon={icons.done} size={10} />
              </span>
              {step}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
