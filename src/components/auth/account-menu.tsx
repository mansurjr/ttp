"use client";
// The "Sign in" link shown at the right of the header for visitors and anonymous guests.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AFTER_SIGN_IN } from "@/config/auth";
import { authText } from "@/content/auth";
import { safeNextPath } from "@/logic/auth-form";
import { AUTH_BUTTON } from "./styles";

/** "Sign in" for visitors and anonymous guests. It brings them back to the page they were on. */
export function SignInLink() {
  const pathname = usePathname();
  const next = safeNextPath(pathname);
  const href = next === AFTER_SIGN_IN || pathname === "/" ? "/signin" : `/signin?next=${encodeURIComponent(next)}`;
  return (
    <Link href={href} className={AUTH_BUTTON.secondary}>
      {authText.account.signIn}
    </Link>
  );
}
