import { Fragment, type CSSProperties } from "react";
import { siGithub } from "simple-icons";
import { siteConfig } from "@/lib/site-config";

const badges = ["SEC-Sourced Financials", "Monte Carlo & Scenario Analysis"];

const HEADLINE_LEAD = "Good financial models don't end in a number.";
const HEADLINE_BRASS = "They end in a decision.";

/**
 * The headline as one span per word, so it can reveal word by word on load
 * (globals.css, .hero-word). The stagger index continues across both parts,
 * so the brass sentence lands last. The text and its wrapping are unchanged.
 */
function words(text: string, offset = 0) {
  return text.split(" ").map((word, i) => (
    <Fragment key={word + i}>
      {i > 0 && " "}
      <span className="hero-word" style={{ "--i": offset + i } as CSSProperties}>
        {word}
      </span>
    </Fragment>
  ));
}

// The LinkedIn "in" mark, drawn here (simple-icons no longer ships LinkedIn's logo and lucide has
// no brand icons): a rounded square with the letters cut out (even-odd fill).
const LINKEDIN_PATH =
  "M3 0h18a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" +
  "M5.2 9.4v9.4h3V9.4zM6.7 4.6a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5z" +
  "M10.4 9.4v9.4h3v-4.7c0-1.3.4-2.4 1.8-2.4 1.3 0 1.5 1.1 1.5 2.4v4.7h3v-5.3c0-2.7-.8-4.4-3.6-4.4-1.4 0-2.3.7-2.8 1.5V9.4z";

/** Icon-only profile links after "Download Resume": circles with the "Email me" pill's border, hover
 *  and height (the pill's 2.5rem plus its 1px border on each side). Below 640px `tap` widens the hit
 *  area to 44 x 44 px without moving anything. */
const PROFILES = [
  { label: "LinkedIn profile (opens in a new tab)", title: "LinkedIn profile", href: siteConfig.linkedin, path: LINKEDIN_PATH },
  { label: "GitHub profile (opens in a new tab)", title: "GitHub profile", href: siteConfig.github, path: siGithub.path },
];

export default function Hero() {
  return (
    <section id="home" className="bg-cream text-charcoal">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-6 pb-4 pt-10 sm:pb-6 sm:pt-14 lg:grid-cols-[1.3fr_0.85fr] lg:items-stretch">
        <div className="flex flex-col justify-center gap-4">
          <span className="text-xs font-semibold uppercase tracking-[0.3em] text-charcoal-soft">
            Sam Felix &mdash; Finance &amp; Analytics
          </span>
          <h1 className="text-4xl font-black leading-[1.1] tracking-tight sm:text-5xl sm:leading-[1.05]">
            {words(HEADLINE_LEAD)}{" "}
            <span className="text-brass">{words(HEADLINE_BRASS, HEADLINE_LEAD.split(" ").length)}</span>
          </h1>
          <p className="max-w-xl text-base leading-7 text-charcoal-soft">
            I build financial models from real company filings, then push
            them further into interactive tools that test scenarios,
            trade-offs, and risk. From forecasting and valuation to capital
            allocation and M&amp;A, the goal is the same: structure the
            decision and find the number that matters.
          </p>
          <p className="text-sm font-semibold text-charcoal">
            Analytics, AI workflows and business development &middot;{" "}
            <span className="whitespace-nowrap">Chicago</span>
          </p>

          <div className="flex flex-wrap gap-1.5 pt-1 sm:gap-2">
            {badges.map((badge) => (
              <div
                key={badge}
                className="flex items-center gap-1.5 rounded-full border border-forest/20 bg-white px-2.5 py-1 sm:rounded-xl sm:px-3 sm:py-1.5"
              >
                <span className="h-1 w-1 shrink-0 rounded-full bg-brass" />
                <span className="text-[0.5625rem] font-semibold uppercase tracking-normal text-charcoal sm:text-[0.6875rem] sm:tracking-wide">
                  {badge}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#work"
              className="tap rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-forest-dark"
            >
              Explore the Work &rarr;
            </a>
            <a
              href={`mailto:${siteConfig.email}`}
              className="tap rounded-full border border-forest/30 px-5 py-2.5 text-sm font-semibold text-charcoal transition-colors hover:border-forest hover:bg-white"
            >
              Email me
            </a>
            <a
              href={siteConfig.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap rounded-full px-1 py-2.5 text-sm font-semibold text-charcoal-soft underline decoration-forest/30 underline-offset-4 transition-colors hover:text-charcoal hover:decoration-forest"
            >
              Download Resume
            </a>
            {/* One group, so the two icons wrap together onto their own line if they don't fit. */}
            <span className="flex items-center gap-3">
              {PROFILES.map((profile) => (
                <a
                  key={profile.href}
                  href={profile.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={profile.label}
                  title={profile.title}
                  className="tap flex h-[calc(2.5rem+2px)] w-[calc(2.5rem+2px)] items-center justify-center rounded-full border border-forest/30 text-charcoal transition-colors hover:border-forest hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-cream"
                >
                  <svg viewBox="0 0 24 24" className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" fill="currentColor" fillRule="evenodd">
                    <path d={profile.path} />
                  </svg>
                </a>
              ))}
            </span>
          </div>
        </div>

        <div className="min-h-[18.75rem] w-full overflow-hidden rounded-3xl border border-forest/15 lg:min-h-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/headshot.webp"
            alt="Sam Felix"
            className="hero-photo h-full w-full object-cover"
          />
        </div>
      </div>
    </section>
  );
}
