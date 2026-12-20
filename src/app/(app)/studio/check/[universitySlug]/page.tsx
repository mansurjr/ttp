// Application Check for one university (spec 2.6 Part 4, F38; address of spec 3.1 with the university slug).
// One checklist that looks at "What you must send", the essays, the tests, the activity list and the deadline
// together. The code lines show at once; the AI "one story" part runs when the student asks for it.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { essayRunner } from "@/ai/essay-runner";
import { ApplicationCheckBoard } from "@/components/studio/application-check-board";
import { STUDIO_PATHS } from "@/components/studio/application-check-hrefs";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON, EmptyArt, PageHeader } from "@/components/ui/surface";
import { applicationCheckText as a, universityShortName } from "@/content/application-check";
import { getAccount } from "@/lib/supabase/account";
import { loadApplicationCheck } from "@/services/application-check";

export const metadata: Metadata = { title: a.metaTitle };

const BACK = `${BUTTON.link} self-start`;

/** No plan yet: build it first (and sign in, when not signed in). Like the other student pages. */
async function BuildPlanFirst({ slug }: { slug: string }) {
  const account = await getAccount();
  const signedIn = Boolean(account && !account.anonymous && account.email);
  const next = encodeURIComponent(STUDIO_PATHS.check(slug));
  return (
    <EmptyArt
      art="clipboard"
      title={a.signIn.title}
      as="h1"
      eager
      className="mx-auto w-full max-w-lg px-6"
      action={
        <>
          <Link href="/start" className={`${BUTTON.primary} min-h-11`}>{a.signIn.build}</Link>
          {signedIn ? null : <Link href={`/signin?next=${next}`} className={`${BUTTON.secondary} min-h-11`}>{a.signIn.signIn}</Link>}
        </>
      }
    />
  );
}

export default async function ApplicationCheckPage({ params }: { params: Promise<{ universitySlug: string }> }) {
  const { universitySlug } = await params;
  const result = await loadApplicationCheck(universitySlug, { aiReady: essayRunner() != null });
  if (!result.ok) {
    if (result.error === "not_found" || result.error === "invalid") notFound();
    if (result.error === "no_student") return <BuildPlanFirst slug={universitySlug} />;
    // error.tsx shows a safe message with Try again (spec 3.3). No detail reaches the student (spec 7.5).
    throw new Error("The application check could not load.");
  }
  const { university, lines, story } = result.data;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <Link href={STUDIO_PATHS.list} className={BACK}>
        <Icon icon={icons.back} size={14} />
        {a.back}
      </Link>
      {/* The short name ("MIT", "HKUST") keeps the title to one or two lines on a phone. */}
      <PageHeader title={a.title(universityShortName(university.name))} art="clipboard">
        <div className="flex w-full flex-col gap-2 text-base leading-relaxed text-ink">
          <p className="font-medium">{a.notAPrediction}</p>
          <p>{a.ownWork}</p>
        </div>
        <Link href={`/universities/${encodeURIComponent(university.slug)}#what-to-send`} className={`${BUTTON.secondary} min-h-11`}>
          {a.universityPage}
          <Icon icon={icons.next} size={14} />
        </Link>
      </PageHeader>
      <ApplicationCheckBoard slug={university.slug} lines={lines} initialStory={story} />
    </div>
  );
}
