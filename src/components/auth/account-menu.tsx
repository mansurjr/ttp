"use client";
// The account button at the right of the header: a letter in a circle that opens a small menu.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useTransition } from "react";
import { Logout01Icon } from "@hugeicons/core-free-icons";
import { signOut } from "@/app/actions";
import { Icon, icons } from "@/components/ui/icons";
import { AFTER_SIGN_IN } from "@/config/auth";
import { authText } from "@/content/auth";
import { safeNextPath } from "@/logic/auth-form";
import { AUTH_BUTTON } from "./styles";

const a = authText.account;
const ITEM =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink outline-none select-none " +
  "data-highlighted:bg-page data-highlighted:text-blue data-disabled:cursor-wait data-disabled:opacity-70";

/** "Sign in" for visitors and anonymous demo users. It brings them back to the page they were on. */
export function SignInLink() {
  const pathname = usePathname();
  const next = safeNextPath(pathname);
  const href = next === AFTER_SIGN_IN || pathname === "/" ? "/signin" : `/signin?next=${encodeURIComponent(next)}`;
  return (
    <Link href={href} className={AUTH_BUTTON.secondary}>
      {a.signIn}
    </Link>
  );
}

export function AccountMenu({ email, firstName }: { email: string; firstName: string | null }) {
  const [pending, startTransition] = useTransition();
  const letter = (firstName ?? email).trim().charAt(0).toUpperCase() || "?";

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={a.menuLabel}
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-blue/20 bg-info-soft font-display text-sm font-semibold text-blue outline-none hover:border-blue data-[state=open]:border-blue"
      >
        {letter}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 w-64 max-w-[calc(100vw-2rem)] rounded-[10px] border border-line bg-card p-1.5 shadow-[0_12px_32px_-12px_color-mix(in_oklch,var(--navy)_25%,transparent)] data-[state=open]:animate-pop-in"
        >
          <div className="px-2.5 pt-1.5 pb-2">
            <p className="text-xs text-muted">{a.signedInAs}</p>
            {firstName ? <p className="truncate text-sm font-semibold text-navy">{firstName}</p> : null}
            <p className={`truncate text-sm ${firstName ? "text-muted" : "font-semibold text-navy"}`} title={email}>{email}</p>
          </div>
          <DropdownMenu.Separator className="mx-1 my-1 h-px bg-line" />
          <DropdownMenu.Item asChild className={ITEM}>
            <Link href="/start">
              <Icon icon={icons.edit} size={16} className="text-muted" />
              {a.myPlan}
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={ITEM}>
            <Link href="/account">
              <Icon icon={icons.profile} size={16} className="text-muted" />
              {a.account}
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item
            disabled={pending}
            className={ITEM}
            onSelect={(event) => {
              // Keep the menu open, so "Signing out..." stays visible until the page changes.
              event.preventDefault();
              startTransition(() => signOut());
            }}
          >
            <Icon icon={pending ? icons.working : Logout01Icon} size={16} className={pending ? "animate-spin text-muted" : "text-muted"} />
            {pending ? a.signingOut : a.signOut}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
