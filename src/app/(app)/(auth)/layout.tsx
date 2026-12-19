// Shared frame for /signin and /signup (spec F2): the blue brand panel on one side, the form card on the other.
// Shared, so switching between the two pages keeps the panel and the tab switch in place.
import { Suspense } from "react";
import { AuthBrandPanel } from "@/components/auth/brand-panel";
import { AuthTabs, AuthTabsFallback } from "@/components/auth/auth-tabs";
import { AUTH_CARD } from "@/components/auth/styles";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 lg:grid-cols-2 lg:gap-6">
      <AuthBrandPanel />
      <section aria-labelledby="auth-title" className={`${AUTH_CARD} p-5 sm:p-8 lg:p-10`}>
        <Suspense fallback={<AuthTabsFallback />}>
          <AuthTabs />
        </Suspense>
        {children}
      </section>
    </div>
  );
}
