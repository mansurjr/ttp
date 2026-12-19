import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { termsText } from "@/content/legal";

export const metadata: Metadata = { title: "Terms of use | TopTierPrep AI" };

export default function TermsPage() {
  return <LegalPage doc={termsText} />;
}
