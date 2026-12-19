// The right end of the header: "Sign in" for visitors and anonymous guests, and "Admin" for admins.
// Signed-in users already have My Profile in the navigation, where Account and Sign out live.
// Only the server decides who sees "Admin" (src/lib/admin-access.ts); the panel checks again on its own.
import Link from "next/link";
import { adminText } from "@/content/admin";
import { isAdmin } from "@/lib/admin-access";
import { getAccount } from "@/lib/supabase/account";
import { SignInLink } from "./account-menu";
import { AUTH_BUTTON } from "./styles";

export async function AccountArea() {
  const account = await getAccount();
  // Without a session only the local dev preview, opened on this computer, can be admin.
  const admin = account ? account.admin : await isAdmin(null);
  // No prefetch: the panel reads every user, so it loads only when an admin opens it.
  const adminLink = admin ? (
    <Link href="/admin" prefetch={false} className={AUTH_BUTTON.secondary}>
      {adminText.nav}
    </Link>
  ) : null;
  if (!account || account.anonymous || !account.email) {
    return (
      <>
        {adminLink}
        <SignInLink />
      </>
    );
  }
  return adminLink;
}
