import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";

// The official TopTierPrep fonts (TopTierPrep front-end): Figtree for text, Bricolage Grotesque for headings.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TopTierPrep AI: universities you can enter and pay for",
  description: "Discover universities, find scholarships, and see what your family would really pay. Every fact has an official source.",
};

// The page may run under the phone notch and home bar; fixed bars add the safe-area padding they need themselves.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Runs before first paint so Night mode never flashes white on reload.
const THEME_INIT = `try{var t=localStorage.getItem("ttp-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${figtree.variable} ${bricolage.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
