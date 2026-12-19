// The right end of the header: "Sign in" for visitors and anonymous demo users, the account menu otherwise.
import { getAccount } from "@/lib/supabase/account";
import { AccountMenu, SignInLink } from "./account-menu";

export async function AccountArea() {
  const account = await getAccount();
  if (!account || account.anonymous || !account.email) return <SignInLink />;
  return <AccountMenu email={account.email} firstName={account.firstName} />;
}

/** Same size as the "Sign in" button, while the session is read. */
export function AccountAreaSkeleton() {
  return <div aria-hidden="true" className="h-9 w-[4.75rem] animate-pulse rounded-lg bg-line" />;
}
