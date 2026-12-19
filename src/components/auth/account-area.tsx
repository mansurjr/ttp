// The right end of the header: "Sign in" for visitors and anonymous guests.
// Signed-in users already have My Profile in the navigation, where Account and Sign out live.
import { getAccount } from "@/lib/supabase/account";
import { SignInLink } from "./account-menu";

export async function AccountArea() {
  const account = await getAccount();
  if (!account || account.anonymous || !account.email) return <SignInLink />;
  return null;
}
