import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { privacyText } from "@/content/legal";

export const metadata: Metadata = { title: "Privacy policy | TopTierPrep AI" };

export default function PrivacyPage() {
  return <LegalPage doc={privacyText} />;
}
