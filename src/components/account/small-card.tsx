// The frame of the small one-task pages (forgot password, new password, stop emails, account deleted):
// one centered card in the sign-in look, a title and a short line under it.
import type { ReactNode } from "react";
import { ACCOUNT_CARD } from "./styles";

export function SmallCard({ titleId, title, intro, children }: { titleId: string; title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <section aria-labelledby={titleId} className={`${ACCOUNT_CARD} mx-auto flex w-full max-w-md flex-col gap-6 p-5 sm:p-8`}>
      <header className="flex flex-col gap-1.5">
        <h1 id={titleId} className="font-display text-2xl font-semibold tracking-tight text-navy sm:text-3xl">{title}</h1>
        {intro ? <p className="text-sm text-muted">{intro}</p> : null}
      </header>
      {children}
    </section>
  );
}
