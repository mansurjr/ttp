// Public landing page (spec F1). Signed-in students go straight to Home (/dashboard).
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Award01Icon, ListViewIcon, Shield01Icon } from "@hugeicons/core-free-icons";
import { signInWithGoogle } from "@/app/(auth)/actions";
import { LandingFaq } from "@/components/landing/faq";
import { Button } from "@/components/ui/button";
import { CampusSkyline } from "@/components/ui/campus-skyline";
import { HiddenField } from "@/components/ui/field";
import { Icon, icons } from "@/components/ui/icons";
import { AFTER_SIGN_IN } from "@/config/auth";
import { marketingLanding as m } from "@/content/home";
import { getAccount } from "@/lib/supabase/account";
import { getExplorerIndex } from "@/services/explorer";
import { getStudent } from "@/services/student";

const FEATURE_ICONS = {
  matches: icons.matches,
  cost: icons.funding,
  scholarships: Award01Icon,
  move: icons.nextMove,
  advisor: icons.advisor,
  plan: ListViewIcon,
} as const;

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" className="shrink-0">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z" />
    </svg>
  );
}

export default async function LandingPage() {
  // Signed-in users skip the public marketing landing: go to Home with a plan, or /start to create one.
  const [student, account] = await Promise.all([getStudent(), getAccount()]);
  if (student) redirect(AFTER_SIGN_IN);
  if (account && !account.anonymous && account.email) redirect("/start");

  // Live checked university count with static fallback if the catalog is unreachable.
  let universityCount = m.explore.fallbackTotal.toLocaleString("en-US");
  try {
    const count = (await getExplorerIndex()).items.length;
    if (count > 0) universityCount = count.toLocaleString("en-US");
  } catch {
    // Keep fallback total.
  }

  return (
    <>
      {/* HERO */}
      <section className="lp-hero lp-wrap lp-section" aria-labelledby="hero-title">
        <div className="lp-hero-copy">
          <h1 className="lp-h1" id="hero-title">
            <span className="ln">{m.hero.titleLine1}</span>
            <span className="ln">{m.hero.titleLine2}</span>
            <span className="ln">
              {m.hero.titleLine3Prefix}
              <span className="lp-u">
                {m.hero.titleLine3Accent}
                <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 8.6Q50 1.4 98 6.2" />
                </svg>
              </span>
              {m.hero.titleLine3Suffix}
            </span>
          </h1>
          <p className="lp-lead">{m.hero.lead}</p>
          <div className="lp-actions">
            <Link href="/start" className="lp-btn lp-btn-primary">
              {m.hero.cta}
              <Icon icon={icons.next} size={18} />
            </Link>
            <Link href="/signin" className="lp-btn lp-btn-quiet lp-mobile-signin">
              {m.hero.signIn}
            </Link>
          </div>
          <p className="lp-trust">
            <span className="lp-trust-ic" aria-hidden="true">
              <Icon icon={Shield01Icon} size={18} />
            </span>
            {m.hero.trust}
          </p>
        </div>

        <div className="lp-stage">
          <CampusSkyline hero />
          <div className="lp-pc-wrap">
            <div className="lp-pcard" role="region" aria-label={m.hero.cardAria}>
              <div className="lp-pc-head">
                <span className="lp-pc-title">{m.hero.cardTitle}</span>
              </div>
              <div className="lp-pc-tile lp-pc-blue">
                <span className="lp-pc-label">{m.hero.matchesLabel}</span>
                <span className="lp-pc-big">{m.hero.matchesCount}</span>
                <span className="lp-pc-sub">{m.hero.matchesSub}</span>
                <Link href="/matches" className="lp-pc-btn">
                  {m.hero.matchesButton}
                  <Icon icon={icons.next} size={14} />
                </Link>
              </div>
              <div className="lp-pc-tile lp-pc-navy">
                <span className="lp-pc-label">{m.hero.costLabel}</span>
                <span className="lp-pc-mid">{m.hero.costValue}</span>
                <span className="lp-pc-sub">{m.hero.costSub}</span>
              </div>
            </div>

            <div className="lp-tilt-wrap" aria-hidden="true">
              <div className="lp-tilt">
                <span className="lp-t-label">{m.hero.moveLabel}</span>
                <span className="lp-t-row">
                  <span className="lp-t-big">{m.hero.moveValue}</span>
                  <span className="lp-t-up">
                    <Icon icon={icons.send} size={16} />
                  </span>
                </span>
                <span className="lp-t-note">{m.hero.moveNote}</span>
              </div>
            </div>

            <div className="lp-obj lp-cap" aria-hidden="true">
              <Image src="/landing/icon-cap-600.webp" width={600} height={600} alt="" sizes="114px" loading="eager" />
            </div>
            <div className="lp-obj lp-globe" aria-hidden="true">
              <Image src="/landing/icon-globe-760.webp" width={760} height={760} alt="" sizes="148px" loading="eager" />
            </div>
          </div>
        </div>
      </section>

      {/* PHONE (live mobile Universities screen, distinct from hero card) + WHAT YOU GET */}
      <section className="lp-kit lp-wrap lp-section" id="overview" aria-labelledby="kit-title">
        <div className="lp-kit-visual">
          <div className="lp-phone">
            <div className="lp-screen">
              <div className="lp-status" aria-hidden="true">
                <span className="lp-island" />
              </div>
              <Image
                src="/landing/phone-universities-light.webp"
                width={390}
                height={700}
                alt={m.phone.altLight}
                sizes="324px"
                className="lp-phone-shot theme-only-light"
              />
              <Image
                src="/landing/phone-universities-dark.webp"
                width={390}
                height={700}
                alt={m.phone.altDark}
                sizes="324px"
                className="lp-phone-shot theme-only-dark"
              />
            </div>
          </div>
        </div>
        <div className="lp-kit-copy">
          <p className="lp-eyebrow">
            <span className="lp-tile" aria-hidden="true">
              <Icon icon={icons.profile} size={20} />
            </span>
            {m.phone.eyebrow}
          </p>
          <h2 className="lp-h2" id="kit-title">
            {m.phone.title}
          </h2>
          <p className="lp-lead">{m.phone.lead}</p>
          <ul className="lp-feats">
            {m.phone.features.map((feat) => (
              <li key={feat.key} className="lp-feat">
                <span className="lp-tile" aria-hidden="true">
                  <Icon icon={FEATURE_ICONS[feat.key as keyof typeof FEATURE_ICONS]} size={20} />
                </span>
                <h3>{feat.title}</h3>
                <p>{feat.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* MATCHES */}
      <section className="lp-band lp-section" id="matches" tabIndex={-1} aria-labelledby="m-title">
        <div className="lp-feature">
          <p className="lp-eyebrow">
            <span className="lp-tile" aria-hidden="true">
              <Icon icon={icons.matches} size={20} />
            </span>
            {m.matches.eyebrow}
          </p>
          <div className="lp-feat-head">
            <h2 className="lp-h2" id="m-title">
              {m.matches.title}
            </h2>
            <p className="lp-lead">{m.matches.lead}</p>
          </div>
          <figure className="lp-frame" aria-label={m.matches.screenAria}>
            <div className="lp-app-screen">
              <div className="lp-as-head">
                <span className="lp-as-title">{m.matches.screenTitle}</span>
                <span className="lp-count">{m.matches.count}</span>
              </div>
              <div className="lp-m-row">
                {m.matches.cards.map((card) => (
                  <article key={card.slug} className="lp-mcard">
                    <div className="lp-mc-top">
                      <div>
                        <h3 className="lp-mc-name">{card.name}</h3>
                        <p className="lp-mc-place">{card.place}</p>
                      </div>
                      <div className="lp-mc-score">
                        <span className="lp-mc-num">
                          {card.score}
                          <small>/100</small>
                        </span>
                        <span className="lp-mc-cap">{m.matches.scoreLabel}</span>
                      </div>
                    </div>
                    <span className="lp-lvl">
                      <i aria-hidden="true" />
                      {card.level}
                    </span>
                    <p className="lp-mc-why">{m.matches.whyTitle}</p>
                    <ul className="lp-ticks">
                      {card.reasons.map((reason) => (
                        <li key={reason}>
                          <span className="lp-ck" aria-hidden="true">
                            <Icon icon={icons.done} size={15} />
                          </span>
                          {reason}
                        </li>
                      ))}
                    </ul>
                    <Link href={`/universities/${card.slug}`} className="lp-mc-btn">
                      {m.matches.detailsButton}
                      <Icon icon={icons.next} size={15} />
                    </Link>
                  </article>
                ))}
              </div>
            </div>
          </figure>
        </div>
      </section>

      {/* REAL COST */}
      <section className="lp-band lp-section" id="cost" tabIndex={-1} aria-labelledby="c-title">
        <div className="lp-feature">
          <p className="lp-eyebrow">
            <span className="lp-tile" aria-hidden="true">
              <Icon icon={icons.funding} size={20} />
            </span>
            {m.cost.eyebrow}
          </p>
          <div className="lp-feat-head">
            <h2 className="lp-h2" id="c-title">
              {m.cost.title}
            </h2>
            <p className="lp-lead">{m.cost.lead}</p>
          </div>
          <div className="lp-bento">
            <div className="lp-bt">
              <div className="lp-bt-screen lp-cost-screen">
                <span className="lp-cs-label">
                  {m.cost.label} <span className="lp-yr">{m.cost.year}</span>
                </span>
                <p className="lp-cs-num">{m.cost.amount}</p>
                <p className="lp-cs-line">{m.cost.line}</p>
              </div>
              <div className="lp-bt-cap">
                <h3>{m.cost.card1Title}</h3>
                <p>{m.cost.card1Text}</p>
              </div>
            </div>
            <div className="lp-bt">
              <div className="lp-bt-screen lp-art-screen" aria-hidden="true">
                <Image src="/landing/icon-cost-600.webp" width={600} height={600} alt="" sizes="210px" />
              </div>
              <div className="lp-bt-cap">
                <h3>{m.cost.card2Title}</h3>
                <p>{m.cost.card2Text}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* UNIVERSITIES */}
      <section className="lp-band lp-section" id="explore" tabIndex={-1} aria-labelledby="e-title">
        <div className="lp-feature lp-uni">
          <div className="lp-uni-copy">
            <p className="lp-eyebrow">
              <span className="lp-tile" aria-hidden="true">
                <Icon icon={icons.website} size={20} />
              </span>
              {m.explore.eyebrow}
            </p>
            <h2 className="lp-h2" id="e-title">
              <span className="lp-giant">{universityCount}</span>
              <span className="lp-giant-sub">{m.explore.subtitle}</span>
            </h2>
            <p className="lp-lead">{m.explore.lead}</p>
          </div>
          <ul className="lp-uni-list" aria-label={m.explore.listAria}>
            {m.explore.sample.map((uni) => (
              <li key={uni.slug}>
                <Link href={`/universities/${uni.slug}`} className="lp-uni-link">
                  <span className="lp-pin" aria-hidden="true">
                    <Icon icon={icons.location} size={20} />
                  </span>
                  <span className="lp-u-txt">
                    <span className="lp-u-name">{uni.name}</span>
                    <span className="lp-u-where">{uni.country}</span>
                  </span>
                  <Icon icon={icons.next} size={16} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* AI ADVISOR */}
      <section className="lp-band lp-section" id="advisor" tabIndex={-1} aria-labelledby="a-title">
        <div className="lp-feature">
          <p className="lp-eyebrow">
            <span className="lp-tile" aria-hidden="true">
              <Icon icon={icons.advisor} size={20} />
            </span>
            {m.advisor.eyebrow}
          </p>
          <div className="lp-feat-head">
            <h2 className="lp-h2" id="a-title">
              {m.advisor.title}
            </h2>
            <p className="lp-lead">{m.advisor.lead}</p>
          </div>
          <div className="lp-adv">
            <figure className="lp-adv-visual">
              <div className="lp-adv-media">
                <Image
                  src="/landing/advisor-real-app.webp"
                  width={1840}
                  height={1168}
                  sizes="(max-width: 980px) 100vw, 720px"
                  alt={m.advisor.shotAlt}
                />
              </div>
            </figure>
            <aside className="lp-chat" aria-label={m.advisor.chatAria}>
              <div className="lp-chat-head">
                <span className="lp-tile" aria-hidden="true">
                  <Icon icon={icons.advisor} size={18} />
                </span>
                {m.advisor.chatTitle}
              </div>
              <div className="lp-chat-body">
                <p className="lp-bub me">{m.advisor.question}</p>
                <div className="lp-bub ai">
                  <p>{m.advisor.answer}</p>
                </div>
                <p className="lp-chat-next">{m.advisor.nextLabel}</p>
                <Link href="/advisor" className="lp-sugg">
                  {m.advisor.nextPrompt}
                  <Icon icon={icons.next} size={15} className="text-muted" />
                </Link>
              </div>
              <Link href="/advisor" className="lp-chat-input">
                <span>{m.advisor.inputPlaceholder}</span>
                <span className="lp-send" aria-hidden="true">
                  <Icon icon={icons.send} size={16} />
                </span>
              </Link>
            </aside>
          </div>
        </div>
      </section>

      {/* FOR FAMILIES */}
      <section className="lp-family lp-wrap lp-section" id="family" tabIndex={-1} aria-labelledby="f-title">
        <figure className="lp-photo">
          <Image
            src="/landing/family-planning.webp"
            width={1200}
            height={1500}
            sizes="(max-width: 980px) min(520px, 92vw), 42vw"
            alt={m.family.photoAlt}
          />
        </figure>
        <div className="lp-family-copy">
          <p className="lp-eyebrow">
            <span className="lp-tile" aria-hidden="true">
              <Icon icon={icons.home} size={20} />
            </span>
            {m.family.eyebrow}
          </p>
          <h2 className="lp-statement" id="f-title">
            {m.family.title}
          </h2>
          <p className="lp-lead">{m.family.lead}</p>
        </div>
      </section>

      {/* PLACES */}
      <section className="lp-places lp-wrap lp-section" id="places" tabIndex={-1} aria-labelledby="p-title">
        <div className="lp-places-head">
          <h2 className="lp-h2c" id="p-title">
            {m.places.title}
          </h2>
          <p className="lp-lead">{m.places.lead}</p>
        </div>
        <ul className="lp-countries" aria-label={m.places.regionsAria}>
          {m.places.regions.map((region) => (
            <li key={region} className="lp-country">
              {region}
            </li>
          ))}
        </ul>
        <ul className="lp-majors" aria-label={m.places.majorsAria}>
          {m.places.majors.map((major) => (
            <li key={major.value}>
              <Link href={`/universities?major=${major.value}`} className="lp-major">
                {major.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* FAQ */}
      <section className="lp-faq lp-wrap lp-section" id="faq" tabIndex={-1} aria-labelledby="q-title">
        <h2 className="lp-h2c" id="q-title">
          {m.faq.title}
        </h2>
        <LandingFaq items={m.faq.items} />
      </section>

      {/* CTA */}
      <section className="lp-cta-wrap lp-wrap lp-section" id="start" tabIndex={-1} aria-labelledby="cta-title">
        <div className="lp-cta">
          <div className="lp-cta-art" aria-hidden="true">
            <Image src="/landing/icon-route-600.webp" width={600} height={600} alt="" sizes="196px" />
          </div>
          <div className="lp-cta-in">
            <h2 id="cta-title">{m.cta.title}</h2>
            <p>{m.cta.subtitle}</p>
            <ol className="lp-steps" aria-label={m.cta.stepsAria}>
              {m.cta.steps.map((step, i) => (
                <li key={step}>
                  <b>{i + 1}</b>
                  {step}
                </li>
              ))}
            </ol>
            <div className="lp-actions">
              <Link href="/start" className="lp-btn lp-btn-blue">
                {m.cta.primary}
                <Icon icon={icons.next} size={18} />
              </Link>
              <form action={signInWithGoogle}>
                <HiddenField name="next" value={AFTER_SIGN_IN} />
                <HiddenField name="from" value="signin" />
                <Button type="submit" variant="unstyled" className="lp-btn lp-btn-white">
                  <GoogleMark />
                  {m.cta.google}
                </Button>
              </form>
              <Link href="/signin" className="lp-btn lp-btn-ghost-dark lp-mobile-signin">
                {m.cta.signIn}
              </Link>
            </div>
          </div>
        </div>
      </section>
      <CampusSkyline />
    </>
  );
}
