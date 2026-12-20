"use client";
// Full-viewport 56% / 44% sliding split matching dsat_front: BrandPanel slides right on Sign in, left on Sign up.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { authText as a } from "@/content/auth";

const SLIDE = "lg:transition-transform lg:duration-[900ms] lg:ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none";

export function AuthSplitFrame({ brand, form }: { brand: ReactNode; form: ReactNode }) {
  const signup = usePathname() === "/signup";
  return (
    <main className="relative min-h-dvh w-full overflow-x-clip bg-card lg:h-dvh lg:overflow-hidden">
      {brand}
      <section
        aria-labelledby="auth-title"
        className={`relative flex min-h-dvh w-full items-center justify-center px-5 py-20 sm:px-8 lg:absolute lg:inset-y-0 lg:left-0 lg:min-h-0 lg:w-[44%] lg:overflow-y-auto lg:px-10 lg:py-16 ${SLIDE} ${
          signup ? "lg:translate-x-[127.2727%]" : "lg:translate-x-0"
        }`}
      >
        <div className="pointer-events-none absolute inset-x-5 top-5 z-10 flex items-center justify-between lg:inset-x-6 lg:top-6">
          <Link
            href="/"
            aria-label={a.tabs.backLabel}
            className="group pointer-events-auto inline-flex h-11 items-center gap-1.5 rounded-full lg:h-9 border border-line bg-card px-3.5 text-sm font-medium text-navy hover:border-blue hover:text-blue hover:shadow-[0_6px_18px_-8px_color-mix(in_oklab,var(--blue)_45%,transparent)] active:scale-95"
          >
            <Icon icon={icons.back} size={15} className="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-0.5" />
            <span>{a.tabs.back}</span>
          </Link>
          <div className="pointer-events-auto">
            <ThemeToggle />
          </div>
        </div>
        <div className="w-full max-w-[380px]">
          <div className="mb-7 flex justify-center lg:hidden">
            <Link href="/" aria-label="TopTierPrep AI home" className="inline-flex min-h-11 items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark */}
              <img src="/brand/toptier-mark.svg" alt="" width={32} height={32} className="rounded-[9px]" />
              <span className="font-display text-lg font-semibold tracking-tight text-navy">
                TopTierPrep <span className="text-blue">AI</span>
              </span>
            </Link>
          </div>
          {form}
        </div>
      </section>
    </main>
  );
}
