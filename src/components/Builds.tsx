import Link from "next/link";
import { builds, type Project } from "@/lib/projects";

function BuildCard({ build }: { build: Project }) {
  return (
    <Link
      href={build.link!}
      className="flex flex-col overflow-hidden rounded-xl border border-forest/15 bg-white transition-colors hover:border-forest/35 lg:flex-row"
    >
      {build.cardThumb && (
        <div className="border-b border-forest/10 bg-cream lg:w-[46%] lg:shrink-0 lg:border-b-0 lg:border-r">
          {/* A capture of the built tool (scripts/capture-tool-thumbnails.mjs); the
              explicit size reserves its 16:7 box before it loads. From lg the capture
              sits beside the text, so the card is about half as tall. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={build.cardThumb.src}
            alt={build.cardThumb.alt}
            width={1200}
            height={525}
            loading="lazy"
            decoding="async"
            className="block aspect-[16/7] h-auto w-full"
          />
          {/* Below the capture, not over it, so it never covers the chart's labels. */}
          {build.cardThumb.label && (
            <p className="px-4 pb-3 lg:px-3 lg:pb-2.5">
              <span className="inline-block rounded-full bg-charcoal px-2.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-cream">
                {build.cardThumb.label}
              </span>
            </p>
          )}
        </div>
      )}
      <div className="flex items-start gap-3 p-4 lg:gap-2.5 lg:p-3.5">
        <span className="text-base">{build.icon}</span>
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h4 className="text-sm font-semibold text-charcoal">
              {build.title}
            </h4>
            <span className="whitespace-nowrap rounded-full bg-brass/15 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-brass-ink">
              Interactive Demo
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-charcoal-soft">
            {build.summary}
          </p>
          <span className="mt-2 inline-block text-xs font-semibold text-forest">
            Try it &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}

function FeaturedBuildCard({ build }: { build: Project }) {
  return (
    <Link
      href={build.link!}
      className="flex flex-col overflow-hidden rounded-2xl border border-forest/15 bg-white transition-colors hover:border-forest/35 lg:flex-row"
    >
      {/* Stacked: the whole wide chart. Side by side (lg): a 40% column as tall as the text,
          the chart cropped around "You are here" and the strategy points to its right. */}
      <div className="aspect-[1208/335] w-full shrink-0 overflow-hidden border-b border-forest/10 bg-cream lg:aspect-auto lg:w-2/5 lg:border-b-0 lg:border-r">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={build.visual}
          alt={`${build.title} preview`}
          className="h-full w-full object-cover object-top lg:object-[68%_center]"
        />
      </div>
      <div className="flex flex-col gap-2.5 p-5 sm:p-6 lg:gap-2 lg:px-5 lg:py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-brass/15 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-brass-ink">
            Interactive Demo
          </span>
          <span className="text-xs font-medium uppercase tracking-wide text-charcoal-soft">
            {build.category}
          </span>
        </div>
        <h3 className="text-xl font-bold tracking-tight text-charcoal lg:text-lg">
          {build.title}
        </h3>
        <p className="max-w-2xl text-sm leading-6 text-charcoal-soft lg:leading-5">
          {build.description ?? build.summary}
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {build.tools.map((tool) => (
            <li
              key={tool}
              className="rounded-full bg-forest/10 px-2.5 py-0.5 text-[0.6875rem] font-medium uppercase tracking-wide text-forest"
            >
              {tool}
            </li>
          ))}
        </ul>
        <span className="tap inline-block text-sm font-semibold text-forest">
          {build.ctaLabel ?? "Try it →"}
        </span>
      </div>
    </Link>
  );
}

export default function Builds() {
  if (builds.length === 0) return null;

  const featured = builds.filter((build) => build.visual);
  const rest = builds.filter((build) => !build.visual);

  return (
    <section id="interactive-tools" className="border-t border-forest/10 bg-cream">
      {/* A sub-section of Projects: a sub-heading's size and tighter padding (tighter still from lg). */}
      <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:py-12 lg:py-10">
        <h2 className="text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
          Interactive Tools
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-charcoal-soft sm:text-base sm:leading-7 lg:text-sm lg:leading-6">
          Financial models you can drive yourself — the assumptions exposed
          and the decision logic stated, not just described.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:gap-4 lg:mt-5 lg:gap-3">
          {featured.map((build) => (
            <FeaturedBuildCard key={build.slug} build={build} />
          ))}

          {rest.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:gap-3">
              {rest.map((build) => (
                <BuildCard key={build.slug} build={build} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
