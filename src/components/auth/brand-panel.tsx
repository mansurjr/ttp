"use client";
// Full-height sliding split brand panel for TopTierPrep AI: curved blue panel with apricot underline,
// an authentic Cost X-Ray / Checked Universities preview card (no fake score bars), and three chips.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authText as a } from "@/content/auth";

const SLIDE = "lg:transition-transform lg:duration-[900ms] lg:ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none";

const PILL_TONES = {
  ok: "bg-[#dcfce7] text-[#15803d]",
  blue: "bg-[#dbeafe] text-[#0f65df]",
  amber: "bg-[#fef3c7] text-[#b45309]",
} as const;

const DOT_TONES = {
  ok: "bg-[#15803d]",
  blue: "bg-[#0f65df]",
  amber: "bg-[#b45309]",
} as const;

const CARD_SHADOW = "0 10px 0 color-mix(in oklch, var(--blue) 76%, var(--navy-solid))";

function SignInPreviewCard() {
  const copy = a.brand.signin;
  return (
    <div
      className="flex w-full max-w-[356px] flex-col gap-3.5 rounded-3xl bg-white p-5 text-left text-[#0f172a]"
      style={{ boxShadow: CARD_SHADOW }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#64748b]">{copy.cardLabel}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${PILL_TONES.ok}`}>{copy.cardBadge}</span>
      </div>
      <div>
        <div className="text-xs font-semibold text-[#0f65df]">{copy.cardSchool}</div>
        <div className="mt-1 font-display text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[#0b1f3a] tabular-nums">
          {copy.cardValue}
        </div>
        <p className="mt-0.5 text-xs text-[#64748b]">{copy.cardNote}</p>
      </div>
      <div className="flex flex-col gap-2 border-t border-[#e2e8f0] pt-3">
        {copy.rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#0f172a]">
              <span className={`size-2 rounded-full ${DOT_TONES[row.tone]}`} />
              {row.label}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PILL_TONES[row.tone]}`}>{row.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SignUpPreviewCard() {
  const copy = a.brand.signup;
  return (
    <div
      className="flex w-full max-w-[356px] flex-col gap-3 rounded-3xl bg-white p-5 text-left text-[#0f172a]"
      style={{ boxShadow: CARD_SHADOW }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#64748b]">{copy.cardLabel}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${PILL_TONES.blue}`}>{copy.cardBadge}</span>
      </div>
      <div className="flex flex-col gap-2">
        {copy.schools.map((school) => (
          <div
            key={school.name}
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f7f9fc] px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#0b1f3a] font-display text-[11px] font-semibold text-white">
                {school.code}
              </span>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-[#0b1f3a]">{school.name}</div>
                <div className="truncate text-[11px] text-[#64748b]">{school.place}</div>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${PILL_TONES[school.tone]}`}>
              {school.tag}
            </span>
          </div>
        ))}
      </div>
      <p className="pt-0.5 text-center text-[11px] text-[#64748b]">{copy.footnote}</p>
    </div>
  );
}

export function AuthBrandPanel() {
  const signup = usePathname() === "/signup";
  const copy = signup ? a.brand.signup : a.brand.signin;
  const accent = a.brand.accent;

  return (
    <aside
      className={`relative z-10 hidden flex-col items-center justify-center gap-7 px-10 py-14 text-center text-white lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[56%] xl:px-14 ${SLIDE} ${
        signup ? "lg:translate-x-0" : "lg:translate-x-[78.5714%]"
      }`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-blue transition-[border-radius,box-shadow] duration-[900ms] ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none ${
          signup
            ? "rounded-l-none rounded-r-[36px] shadow-[24px_0_60px_rgb(15_101_223_/_0.18)]"
            : "rounded-l-[36px] rounded-r-none shadow-[-24px_0_60px_rgb(15_101_223_/_0.18)]"
        }`}
      />

      <Link
        href="/"
        aria-label="TopTierPrep AI home"
        className="absolute top-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2.5 rounded-lg px-2 py-1 focus-visible:shadow-[0_0_0_3px_rgb(255_255_255_/_0.65)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark */}
        <img src="/brand/toptier-mark.svg" alt="" width={30} height={30} className="rounded-[8px] ring-1 ring-white/30" />
        <span className="font-display text-xl font-semibold tracking-tight">{a.brand.eyebrow}</span>
      </Link>

      <div key={signup ? "signup" : "signin"} aria-hidden="true" className="auth-brand-enter relative z-10 flex w-full max-w-[490px] flex-col items-center gap-7">
        <div>
          <h2 className="mx-auto max-w-[470px] font-display text-[40px] leading-[1.1] font-semibold tracking-[-0.025em] text-balance xl:text-[44px]">
            {copy.lead}{" "}
            <span className="whitespace-nowrap underline decoration-[5px] underline-offset-[7px]" style={{ textDecorationColor: accent }}>
              {copy.highlight}
            </span>{" "}
            {copy.tail}
          </h2>
          <p className="mx-auto mt-3.5 max-w-[390px] text-[15px] leading-relaxed text-balance text-white/90">{copy.sub}</p>
        </div>

        {signup ? <SignUpPreviewCard /> : <SignInPreviewCard />}

        <ul className="flex flex-wrap justify-center gap-2">
          {copy.chips.map((chip) => (
            <li key={chip} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a]">
              <span className="size-2 rounded-full" style={{ backgroundColor: accent }} />
              {chip}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
