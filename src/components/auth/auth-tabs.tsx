"use client";
// "Sign in | Create account" switch. It lives in the shared layout, so it stays on screen between the two
// pages and its white marker slides across instead of jumping.
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AFTER_SIGN_IN } from "@/config/auth";
import { authText as a } from "@/content/auth";
import { safeNextPath } from "@/logic/auth-form";

const TAB = "relative z-10 flex h-9 items-center justify-center rounded-md px-2 text-sm font-medium outline-none";

export function AuthTabs() {
  const pathname = usePathname();
  const next = safeNextPath(useSearchParams().get("next"));
  return <Tabs onSignUp={pathname === "/signup"} next={next} />;
}

/** The same switch without reading the address, while the page loads. */
export function AuthTabsFallback() {
  const pathname = usePathname();
  return <Tabs onSignUp={pathname === "/signup"} next={AFTER_SIGN_IN} />;
}

function Tabs({ onSignUp, next }: { onSignUp: boolean; next: string }) {
  const query = next === AFTER_SIGN_IN ? "" : `?next=${encodeURIComponent(next)}`;
  return (
    <nav aria-label={a.tabs.label} className="relative mb-7 grid grid-cols-2 rounded-lg border border-line bg-page p-1">
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md border border-line bg-card shadow-[0_1px_2px_color-mix(in_oklch,var(--navy)_8%,transparent)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${onSignUp ? "translate-x-full" : "translate-x-0"}`}
      />
      <Link href={`/signin${query}`} aria-current={onSignUp ? undefined : "page"} className={`${TAB} ${onSignUp ? "text-muted hover:text-navy" : "text-navy"}`}>
        {a.tabs.signIn}
      </Link>
      <Link href={`/signup${query}`} aria-current={onSignUp ? "page" : undefined} className={`${TAB} ${onSignUp ? "text-navy" : "text-muted hover:text-navy"}`}>
        {a.tabs.signUp}
      </Link>
    </nav>
  );
}
