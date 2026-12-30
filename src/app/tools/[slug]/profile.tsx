import type { Metadata } from "next";
import Link from "next/link";
import { VerifiedTick } from "@/components/ui/verified-tick";
import { notFound, permanentRedirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Code2,
  Globe,
  Link2,
  MessageCircle,
  Play,
  Share2,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { AppShell } from "@/components/app/app-shell";
import { AccountNotices } from "@/components/app/account-notices";
import { AdminLink } from "@/components/app/admin-link";
import { CopyLink } from "@/components/ui/copy-link";
import { ToolActions } from "@/components/tools/tool-actions";
import { VerificationRequest } from "@/components/tools/verification-request";
import { arePaidPlansOn } from "@/lib/platform/settings";
import { SponsorLink } from "@/components/tools/sponsor-link";
import { LaunchFeatureButton } from "@/components/tools/launch-feature";
import { CompareLink } from "@/components/compare/compare-link";
import {
  RatingSummary,
  ReviewComposer,
  ReviewList,
  Stars,
} from "@/components/tools/tool-reviews";
import {
  getDeveloperCard,
  getRatingBreakdown,
  getToolPriceCheck,
  getToolProfile,
  resolveToolSlugRedirect,
  getToolReviews,
  type PriceCheck,
  getViewerState,
  getVerificationRequestState,
  getSponsorshipState,
  type ToolProfile,
} from "@/lib/tools/queries";
import { recordToolView } from "@/lib/telemetry";
import { shortDate } from "@/lib/compare/present";
import { Suspense } from "react";
import { getAdminSession } from "@/lib/admin/guard";
import { ProfileRecommendations } from "@/components/recommend/profile-recommendations";
import { RecommendationsSkeleton } from "@/components/recommend/recommendations";
import { RecommendationTracker } from "@/components/recommend/recommendation-tracker";
import { ScreenshotGallery } from "@/components/tools/screenshot-gallery";

/*
  The public tool profile.

  Everything here is read with the anon client, whose RLS policy on tools
  allows status = 'approved' and nothing else. A draft is a 404 to everybody
  including its own developer, which is deliberate: the owner reads their draft
  in the developer workspace, where it is labelled as one.

  Three rules this page keeps that are easy to break:

    1. No invented numbers (D13, D30). A rating that nobody has given says
       "Not rated yet", never 0.0. A count of zero is hidden rather than shown.
    2. Lime is an accent (D2). It is the primary button, the active state and
       the filled star. It never carries white text and it is never a wash.
    3. The dislike count is never rendered. It is not even readable by this
       page: the column is absent from the client select grant.
*/

/*
  Shared by two routes (usage audit, 2026-11-18):

    /tools/[slug]        live, for signed in visitors (their reaction, saved
                         state, review, owner controls, admin debug).
    /anon/tools/[slug]   the signed out render, cached for five minutes.

  src/proxy.ts rewrites a visitor with no session cookie to the second, so the
  great majority of profile views (crawlers, links from social posts) are
  served from cache instead of a fresh render with seven database reads. The
  page they get is the one they always got: blank viewer state.

  `cached` only stops what must not happen during a cache refresh: recording a
  view (a signed out view is recorded by /api/telemetry/pageview instead) and
  reading ?debug.
*/
export async function toolProfileMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = await getToolProfile(slug);
  if (!tool) return { title: "Tool not found" };

  return {
    title: tool.name,
    description: tool.tagline ?? tool.description?.slice(0, 160) ?? undefined,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: {
      title: tool.name,
      description: tool.tagline ?? undefined,
      /* The logo, not the cover. Covers were removed from the profile on
         founder instruction, so the share card now shows the same mark the
         page does rather than an image nobody can see on the page itself. */
      images: tool.logo_url ? [tool.logo_url] : undefined,
    },
  };
}

const LINK_META: Record<string, { label: string; icon: typeof Globe }> = {
  demo: { label: "Live demo", icon: Play },
  github: { label: "GitHub", icon: Code2 },
  discord: { label: "Discord", icon: MessageCircle },
  x: { label: "X", icon: Link2 },
  linkedin: { label: "LinkedIn", icon: Link2 },
  api: { label: "API", icon: Link2 },
  changelog: { label: "Changelog", icon: Link2 },
  pricing: { label: "Pricing", icon: Link2 },
  other: { label: "More", icon: Link2 },
};

function Section({
  title,
  children,
  id,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-10">
      <h2 className="font-display text-[20px] font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Logo({ tool }: { tool: ToolProfile }) {
  if (tool.logo_url) {
    /* A plain img, following tool-cards.tsx: these are third party hosts and
       next/image would need every one of them allowlisted. */
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={tool.logo_url}
        alt=""
        /*
          A circle, founder instruction 2026-09-19. object-contain stays and
          the padding goes up a step: a circle clips its corners, so a wide
          wordmark inside a squared box would lose its ends. Contained and
          inset, the whole mark sits inside the circle instead.
        */
        className="size-16 shrink-0 rounded-full border border-border bg-background object-contain p-2"
      />
    );
  }
  return (
    <span
      aria-hidden
      /* The fallback matches the shape, or a tool with no logo would be the
         one square mark on a page of circles. */
      className="flex size-16 shrink-0 items-center justify-center rounded-full border border-border bg-surface font-display text-[26px] font-semibold text-muted"
    >
      {tool.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export async function ToolProfilePage({
  params,
  searchParams,
  cached = false,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ debug?: string }>;
  cached?: boolean;
}) {
  const { slug } = await params;
  const tool = await getToolProfile(slug);
  if (!tool) {
    /* A renamed tool's old address goes to its new one, permanently (D275). */
    const moved = await resolveToolSlugRedirect(slug);
    if (moved) permanentRedirect(`/tools/${moved}`);
    notFound();
  }

  const [viewer, reviews, breakdown, developer, priceCheck] = await Promise.all([
    getViewerState(tool.id, tool.developer_id),
    getToolReviews(tool.id),
    getRatingBreakdown(tool.id),
    getDeveloperCard(tool.developer_id, tool.id),
    getToolPriceCheck(tool.id),
  ]);
  /* Only the owner sees Request verification, so only the owner pays for it. */
  const verification =
    viewer.isOwner && viewer.userId && !tool.verified
      ? await getVerificationRequestState(tool.id, viewer.userId)
      : null;
  /* Which way the locked message points: the Elite plan or a sponsorship (D271). */
  const plansOn = verification ? await arePaidPlansOn() : false;
  /* Owner only too (D204). Formatted here, with the zone pinned, so the
     server and the browser print the same date. */
  const sponsorship = viewer.isOwner ? await getSponsorshipState(tool.id) : undefined;
  const sponsorEnds = sponsorship?.ends_at
    ? new Date(sponsorship.ends_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : null;

  /* ?debug=1 shows how the recommendations were made, to admins only; anyone
     else asking gets the ordinary page (the Explore and Compare gate). */
  const debugRequested = !cached && (await searchParams)?.debug === "1";
  const debug = debugRequested && viewer.signedIn ? (await getAdminSession()) !== null : false;

  /*
    Record the view, after the page has already resolved.

    Not awaited: a telemetry insert must never be something a reader waits on,
    and if it fails the page is unaffected.
  */
  if (!cached) void recordToolView({ toolId: tool.id, userId: viewer.userId, source: "direct" });

  /*
    The profile's own media and the developer's launch posts are the same
    table and two different things. is_update is what separates them: a
    screenshot of the product belongs under Screenshots, a screenshot of what
    shipped last week belongs under What's new.
  */
  const profileMedia = tool.media.filter((m) => !m.is_update);
  const updates = tool.media.filter((m) => m.is_update);

  /*
    There is no cover any more, founder instruction 2026-09-18. The kind still
    exists in the database and older tools still have a row, because nothing
    here destroys a developer's upload. It simply stops being rendered, and the
    submission form stopped collecting it, so the set drains rather than being
    deleted. Screenshots are where a wide image belongs.
  */
  const screenshots = profileMedia
    .filter((m) => m.kind === "screenshot" && m.url)
    .map((m) => ({ id: m.id, url: m.url!, caption: m.caption ?? null }));
  const videos = profileMedia.filter((m) => m.kind === "video");
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const shareUrl = `${site}/tools/${tool.slug}`;

  return (
    <AppShell
      banner={<AccountNotices />}
      adminLink={<AdminLink />}
      signedIn={viewer.signedIn}
    >
      <Container className="max-w-[820px] py-8 sm:py-12">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-[14px] text-muted transition-colors duration-200 ease-out hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Explore tools
        </Link>

        {/* ------------------------------------------------------------ header */}

        {/*
          Centred, founder instruction 2026-09-18. The logo used to sit to the
          left of the name with the text ragged beside it, under a 3:1 cover.
          Both are gone. One column, centre aligned, which is the same shape at
          390px and at 1440 and so needs no second layout for mobile.
        */}
        <div className="mt-6 flex flex-col items-center text-center">
          <Logo tool={tool} />

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <h1 className="font-display text-[clamp(1.7rem,4vw,2.3rem)] font-semibold leading-tight">
              {tool.name}
            </h1>
            {tool.verified ? (
              <VerifiedTick label="Verified tool" className="size-6" />
            ) : null}
          </div>

          {tool.tagline ? (
            <p className="mt-2 max-w-[56ch] text-[16px] leading-relaxed text-muted">
              {tool.tagline}
            </p>
          ) : null}

          {tool.rating != null && tool.rating_count > 0 ? (
            <a
              href="#reviews"
              className="mt-2 inline-flex items-center gap-2 text-[14px] underline-offset-4 hover:underline"
            >
              <Stars value={tool.rating} />
              <span className="tabular-nums">{tool.rating.toFixed(1)}</span>
              <span className="text-muted">
                ({tool.rating_count} {tool.rating_count === 1 ? "rating" : "ratings"})
              </span>
            </a>
          ) : (
            <p className="mt-2 text-[14px] text-muted">Not rated yet</p>
          )}

          {/* Categories are structure, hashtags are what the developer called
              it. Both render, and neither is interactive yet: a chip that leads
              nowhere is worse than a label. */}
          {tool.categories.length > 0 || tool.tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {tool.categories.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-border px-2.5 py-1 text-[13px]"
                >
                  {c}
                </span>
              ))}
              {tool.tags.map((t) => (
                <span key={t} className="rounded-full px-2.5 py-1 text-[13px] text-muted">
                  #{t}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {tool.website_url ? (
            <ButtonLink href={tool.website_url} target="_blank" rel="noopener noreferrer nofollow">
              Try {tool.name}
              <ExternalLink className="size-4" aria-hidden />
            </ButtonLink>
          ) : null}

          {/* Opens Compare with this tool already in the first column. */}
          <CompareLink type="tool" slug={tool.slug} name={tool.name} variant="button" className="h-11 rounded-xl px-[22px] text-[15px]" />

          {/* Went to /developer/tools, the LIST, which is why editing looked
              broken: the control existed and its destination never did. */}
          {viewer.isOwner ? (
            <ButtonLink
              href={`/developer/tools/${tool.id}/edit`}
              variant="outline"
              size="sm"
            >
              Edit tool
            </ButtonLink>
          ) : null}

          {/* Owner only, and it is not an edit. Posting news does not change
              what the listing claims, so unlike Edit tool it does not send a
              live tool back for review. It opens here as a dialog with the
              choice of tool page only or tool page and feed (D202), so the
              developer never leaves the tool to announce something on it.

              Plus, not Sparkles, founder instruction 2026-09-18. Sparkles was
              then the Verified badge (now a blue tick, D201), so the same mark
              meant two different things on one screen. A plus says "add one of
              these", which is what the control does. */}
          {viewer.isOwner ? (
            <LaunchFeatureButton
              toolId={tool.id}
              slug={tool.slug}
              toolName={tool.name}
              logoUrl={tool.logo_url}
            />
          ) : null}

          {/* The owner's link, announcement and badge. */}
          {viewer.isOwner ? (
            <ButtonLink href={`/developer/tools/${tool.id}/share`} variant="outline" size="sm">
              <Share2 className="size-4" aria-hidden />
              Share your tool
            </ButtonLink>
          ) : null}

          {/* Elite only, an admin accepts it (D201). */}
          {verification ? (
            <VerificationRequest
              toolId={tool.id}
              slug={tool.slug}
              toolName={tool.name}
              verified={tool.verified}
              state={verification}
              plansOn={plansOn}
            />
          ) : null}

          {/* Goes to the Sponsored page in Pricing (D204). */}
          {viewer.isOwner ? (
            <SponsorLink state={sponsorship ?? null} endsLabel={sponsorEnds} slug={tool.slug} />
          ) : null}
        </div>

        <ToolActions
          toolId={tool.id}
          slug={tool.slug}
          likeCount={tool.like_count}
          reaction={viewer.reaction}
          saved={viewer.saved}
          reported={viewer.reported}
          signedIn={viewer.signedIn}
          shareUrl={shareUrl}
        />

        <CopyLink url={shareUrl} label={`Link to ${tool.name}`} className="mt-3" />

        {/* ------------------------------------------------------- what it does */}

        {tool.description ? (
          <Section title="What it does">
            <p className="whitespace-pre-wrap text-[16px] leading-relaxed">
              {tool.description}
            </p>
          </Section>
        ) : null}

        {tool.features.length > 0 ? (
          <Section title="Features">
            <ul className="grid gap-2 sm:grid-cols-2">
              {tool.features.map((f) => (
                <li
                  key={f}
                  className="rounded-xl border border-border px-4 py-3 text-[15px]"
                >
                  {f}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {/* ----------------------------------------------------------- updates */}

        {updates.length > 0 ? (
          <Section title="What's new">
            <ul className="space-y-4">
              {updates.map((u) => (
                <li
                  key={u.id}
                  className="rounded-xl border border-border p-4"
                >
                  <p className="text-[15px] font-medium">{u.caption}</p>

                  {u.kind === "screenshot" && u.url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={u.url}
                      alt=""
                      loading="lazy"
                      className="mt-3 w-full rounded-lg border border-border object-cover"
                    />
                  ) : null}

                  {u.kind === "video" && u.url ? (
                    /* An anchor, not an embed, for the same reason the Video
                       section below is one: a third party player would load
                       their scripts and cookies into a Celpare page. */
                    <a
                      href={u.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="mt-3 flex items-center gap-3 rounded-lg border border-border px-4 py-3 transition-colors duration-200 ease-out hover:bg-surface"
                    >
                      <Play className="size-5 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 text-[14px]">Watch it</span>
                      <ExternalLink className="size-4 shrink-0 text-muted" aria-hidden />
                    </a>
                  ) : null}

                  {u.link_url ? (
                    <a
                      href={u.link_url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="mt-3 inline-flex items-center gap-1.5 text-[14px] underline underline-offset-4 transition-colors duration-200 ease-out hover:text-muted"
                    >
                      {u.kind === "link" ? "Take a look" : "More about this"}
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  ) : null}

                  {u.post_id ? (
                    <Link
                      href={`/community/${u.post_id}`}
                      className="mt-3 flex w-fit items-center gap-1.5 text-[13px] text-muted transition-colors duration-200 ease-out hover:text-foreground"
                    >
                      <span aria-hidden className="size-1.5 rounded-full bg-accent" />
                      Also in the feed
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {/* ------------------------------------------------------------- media */}

        {videos.length > 0 ? (
          <Section title="Video">
            <ul className="space-y-4">
              {videos.map((v) => (
                <li key={v.id}>
                  {/* An anchor, not an embed. Embedding a third party player
                      would load their scripts and their cookies into a Celpare
                      page, which is a privacy decision nobody made. */}
                  <a
                    href={v.url ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="flex items-center gap-3 rounded-xl border border-border px-4 py-3 transition-colors duration-200 ease-out hover:bg-surface"
                  >
                    <Play className="size-5 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 text-[15px]">
                      {v.caption ?? "Watch the demo"}
                    </span>
                    <ExternalLink className="size-4 shrink-0 text-muted" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {screenshots.length > 0 ? (
          <Section title="Screenshots">
            <ScreenshotGallery items={screenshots} />
          </Section>
        ) : null}

        {/* ----------------------------------------------------------- pricing */}

        <Section title="Pricing and availability">
          <dl className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
            <div className="bg-background p-4">
              <dt className="text-[13px] text-muted">Pricing</dt>
              <dd className="mt-1 text-[15px]">{tool.pricing ?? "Not stated"}</dd>
            </div>
            <div className="bg-background p-4">
              <dt className="text-[13px] text-muted">Pricing model</dt>
              <dd className="mt-1 text-[15px] capitalize">
                {tool.pricing_model ?? "Not stated"}
              </dd>
            </div>
            <div className="bg-background p-4">
              <dt className="text-[13px] text-muted">Platforms</dt>
              <dd className="mt-1 text-[15px]">
                {tool.platforms.length > 0 ? tool.platforms.join(", ") : "Not stated"}
              </dd>
            </div>
            <div className="bg-background p-4">
              <dt className="text-[13px] text-muted">In the catalogue since</dt>
              <dd className="mt-1 text-[15px]">
                {/* shortDate, so it reads "13 Sep 2026" like Prices checked
                    below rather than en-GB's "13 Sept 2026". */}
                {shortDate(tool.published_at ?? tool.submitted_at)}
              </dd>
            </div>
            <div className="bg-background p-4 sm:col-span-2">
              <dt className="text-[13px] text-muted">Prices checked</dt>
              <dd className="mt-1 text-[15px]">
                <PriceCheckLine check={priceCheck} />
              </dd>
            </div>
          </dl>
        </Section>

        {/* ------------------------------------------------------------- links */}

        <Section title="Links">
          <ul className="flex flex-wrap gap-2">
            {tool.website_url ? (
              <LinkChip href={tool.website_url} label="Website" Icon={Globe} />
            ) : null}
            {tool.docs_url ? (
              <LinkChip href={tool.docs_url} label="Documentation" Icon={BookOpen} />
            ) : null}
            {tool.links.map((l) => {
              const meta = LINK_META[l.kind] ?? LINK_META.other;
              return <LinkChip key={l.kind} href={l.url} label={meta.label} Icon={meta.icon} />;
            })}
          </ul>
        </Section>

        {/* ----------------------------------------------------------- ratings */}

        <Section title="Ratings and reviews" id="reviews">
          <div className="space-y-4">
            <RatingSummary
              rating={tool.rating}
              count={tool.rating_count}
              breakdown={breakdown}
            />
            <ReviewComposer
              toolId={tool.id}
              slug={tool.slug}
              signedIn={viewer.signedIn}
              mine={viewer.myReview}
            />
            <ReviewList reviews={reviews} viewerId={viewer.userId} />
          </div>
        </Section>

        {/* --------------------------------------------------------- developer */}

        {developer ? (
          <Section title="Developer">
            <div className="rounded-2xl border border-border p-5">
              <div className="flex items-start gap-3">
                {developer.avatar_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={developer.avatar_url}
                    alt=""
                    className="size-11 shrink-0 rounded-full border border-border object-cover"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface font-display text-[16px] font-semibold text-muted"
                  >
                    {(developer.full_name || developer.username || "D").charAt(0).toUpperCase()}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {developer.username ? (
                      <Link
                        href={`/u/${developer.username}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {developer.full_name || developer.username}
                      </Link>
                    ) : (
                      <span className="font-medium">{developer.full_name ?? "Developer"}</span>
                    )}
                    {developer.verified ? (
                      <VerifiedTick label="Verified developer" />
                    ) : null}
                  </div>

                  {developer.otherTools.length > 0 ? (
                    <>
                      <p className="mt-2 text-[13px] text-muted">Also by them</p>
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {developer.otherTools.map((t) => (
                          <li key={t.slug}>
                            <Link
                              href={`/tools/${t.slug}`}
                              className="inline-block rounded-full border border-border px-2.5 py-1 text-[13px] transition-colors duration-200 ease-out hover:bg-surface"
                            >
                              {t.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </Section>
        ) : (
          <Section title="Developer">
            <p className="text-[14px] leading-relaxed text-muted">
              This listing was added by Celpare rather than submitted by the
              people who build it. If that is you, email us from your
              company&apos;s domain to correct it, take it over or remove it.{" "}
              <Link href="/help/your-tool-is-listed" className="underline underline-offset-2">
                How to send a request
              </Link>
              .
            </p>
          </Section>
        )}

        {/* --------------------------------------------- recommendations (4BK) */}

        <Suspense fallback={<RecommendationsSkeleton title={`Alternatives to ${tool.name}`} />}>
          <ProfileRecommendations
            type="tool"
            id={tool.id}
            slug={tool.slug}
            name={tool.name}
            viewerId={viewer.userId}
            signedIn={viewer.signedIn}
            debug={debug}
          />
        </Suspense>
        <RecommendationTracker />
      </Container>
    </AppShell>
  );
}

function LinkChip({
  href,
  label,
  Icon,
}: {
  href: string;
  label: string;
  Icon: typeof Globe;
}) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex items-center gap-2 rounded-full border border-border px-3.5 py-2 text-[14px] transition-colors duration-200 ease-out hover:bg-surface"
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {label}
        <ExternalLink className="size-3.5 shrink-0 text-muted" aria-hidden />
      </a>
    </li>
  );
}

/*
  When the prices were last checked against a source (2026-11-12).

  Same wording rule as Compare's ProvenanceLine: "Verified" only with a
  verified_at date, past STALE_AFTER_DAYS (worked out by getToolPriceCheck, as
  render must stay pure) the date stays and "may be out of date" is added, and
  the source link says it opens in a new tab. No date says
  so plainly instead of borrowing the listing's own last change, which is not a
  check.
*/
function PriceCheckLine({ check }: { check: PriceCheck }) {
  if (check.state === "error") {
    return <span className="text-muted">Could not load when prices were last checked.</span>;
  }
  if (check.state === "none") {
    return (
      <span className="text-muted">
        Not yet checked against the provider&apos;s pricing page. Confirm on their site before you buy.
      </span>
    );
  }
  return (
    <span>
      Verified {shortDate(check.verifiedAt)}
      {check.stale ? ", may be out of date" : ""}
      {" against "}
      <a
        href={check.sourceUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex items-center gap-1 underline underline-offset-2 transition-colors duration-200 ease-out hover:text-muted"
      >
        {check.sourceLabel ?? "the provider's pricing page"}
        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
        <span className="sr-only">, opens in a new tab</span>
      </a>
    </span>
  );
}
