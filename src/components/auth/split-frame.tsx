"use client";
// Full-viewport 56% / 44% sliding split matching dsat_front: BrandPanel slides right on Sign in, left on Sign up.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const SLIDE = "lg:transition-transform lg:duration-[900ms] lg:ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none";

export function AuthSplitFrame({ brand, form }: { brand: ReactNode; form: ReactNode }) {
  const signup = usePathname() === "/signup";
  return (
    <main className="relative min-h-dvh w-full overflow-x-clip bg-card lg:h-dvh lg:overflow-hidden">
      {brand}
      <section
        aria-labelledby="auth-title"
        className={`relative flex min-h-dvh w-full items-center justify-center px-5 py-16 sm:px-8 lg:absolute lg:inset-y-0 lg:left-0 lg:min-h-0 lg:w-[44%] lg:overflow-y-auto lg:px-10 lg:py-12 ${SLIDE} ${
          signup ? "lg:translate-x-[127.2727%]" : "lg:translate-x-0"
        }`}
      >
        <div
          className={`absolute top-5 right-5 lg:top-6 lg:right-auto lg:transition-[left] lg:duration-[900ms] lg:ease-[cubic-bezier(.76,0,.24,1)] motion-reduce:transition-none ${
            signup ? "lg:left-[calc(100%-60px)]" : "lg:left-6"
          }`}
        >
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[380px]">
          <div className="mb-7 flex justify-center lg:hidden">
            <Link href="/" aria-label="TopTierPrep AI home" className="inline-flex items-center gap-2.5">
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
