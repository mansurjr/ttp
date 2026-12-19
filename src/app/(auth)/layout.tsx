// Full-viewport split auth layout matching dsat_front: 56% curved blue brand panel + 44% centered form column.
// Lives outside (app) so /signin and /signup fill the screen with no app navbar.
import { Suspense } from "react";
import "./auth-motion.css";
import { AuthTabs, AuthTabsFallback } from "@/components/auth/auth-tabs";
import { AuthBrandPanel } from "@/components/auth/brand-panel";
import { AuthSplitFrame } from "@/components/auth/split-frame";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AuthSplitFrame
        brand={<AuthBrandPanel />}
        form={
          <>
            <Suspense fallback={<AuthTabsFallback />}>
              <AuthTabs />
            </Suspense>
            {children}
          </>
        }
      />
    </Suspense>
  );
}
