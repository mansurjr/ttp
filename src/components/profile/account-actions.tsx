"use client";
// Account section on My Profile: link to /account settings and Sign out (moved here from the header menu).
import Link from "next/link";
import { useTransition } from "react";
import { Logout01Icon } from "@hugeicons/core-free-icons";
import { signOut } from "@/app/actions";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON, Panel } from "@/components/ui/surface";
import { authText } from "@/content/auth";
import { profileText as p } from "@/content/profile";

const a = authText.account;

export function ProfileAccountCard({ email, firstName }: { email: string; firstName: string | null }) {
  const [pending, startTransition] = useTransition();

  return (
    <Panel labelledBy="profile-account" className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 id="profile-account" className="font-display text-xl font-semibold text-navy">{p.accountTitle}</h2>
        <p className="mt-1.5 text-xs font-medium text-muted">{a.signedInAs}</p>
        {firstName ? <p className="mt-0.5 truncate text-sm font-semibold text-navy">{firstName}</p> : null}
        <p className={`truncate text-sm ${firstName ? "text-muted" : "mt-0.5 font-semibold text-navy"}`} title={email}>{email}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
        <Link href="/account" className={BUTTON.secondary}>
          <Icon icon={icons.profile} size={16} />
          {a.account}
        </Link>
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => signOut())}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-line bg-card px-5 py-2.5 text-sm font-medium text-bad hover:border-bad hover:bg-bad-soft disabled:cursor-wait disabled:opacity-60"
        >
          <Icon icon={pending ? icons.working : Logout01Icon} size={16} />
          {pending ? a.signingOut : a.signOut}
        </button>
      </div>
    </Panel>
  );
}
