"use client";
// Gliding pill tab switch matching dsat_front: solid blue pill slides cleanly between Sign in and Sign up.
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AFTER_SIGN_IN } from "@/config/auth";
import { authText as a } from "@/content/auth";
import { safeNextPath } from "@/logic/auth-form";

// 44 px tall to tap on phones and tablets, the compact 36 px on a laptop.
const TAB = "relative z-10 flex min-h-11 items-center justify-center rounded-full py-2 text-sm font-semibold outline-none transition-colors duration-300 lg:min-h-0";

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
    <nav aria-label={a.tabs.label} className="relative mb-5 grid grid-cols-2 rounded-full bg-surface p-1">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-blue shadow-xs transition-transform duration-[450ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none"
        style={{ transform: onSignUp ? "translateX(100%)" : "translateX(0%)" }}
      />
      <Link
        href={`/signin${query}`}
        aria-current={onSignUp ? undefined : "page"}
        className={`${TAB} ${onSignUp ? "text-muted hover:text-navy" : "text-white"}`}
      >
        {a.tabs.signIn}
      </Link>
      <Link
        href={`/signup${query}`}
        aria-current={onSignUp ? "page" : undefined}
        className={`${TAB} ${onSignUp ? "text-white" : "text-muted hover:text-navy"}`}
      >
        {a.tabs.signUp}
      </Link>
    </nav>
  );
}
