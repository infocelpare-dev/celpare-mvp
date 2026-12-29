import type { Metadata } from "next";
import Link from "next/link";
import { Scale } from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import { AccountNotices } from "@/components/app/account-notices";
import { AdminLink } from "@/components/app/admin-link";
import { Container } from "@/components/ui/container";
import { EndOfList } from "@/components/ui/end-of-list";
import { ButtonLink } from "@/components/ui/button";
import { BackToTop } from "@/components/ui/back-to-top";
import { SparkIcon } from "@/components/ui/spark-icon";
import { CompareProvider } from "@/components/compare/compare-provider";
import { CompareBuilder, type BuilderSlot } from "@/components/compare/builder";
import { AskAboutComparison, CompareActions } from "@/components/compare/compare-actions";
import { ModelsView } from "@/components/compare/models-view";
import {
  CompareDebugPanel,
  CostSection,
  FitSection,
  KeyDifferences,
  MixedPanel,
  PerformanceSection,
  TradeoffChart,
} from "@/components/compare/engine-sections";
import {
  CapabilitiesSection,
  PricingSection,
  PrivacySection,
  ReviewsSection,
  SECTION_LABELS,
  SourcesSection,
  SummarySection,
  TechnicalSection,
  TradeOffsSection,
  UseCasesSection,
  type SectionId,
  type SectionProps,
} from "@/components/compare/sections";
import { cn } from "@/lib/utils";
import { createClient, getCurrentUser, isSupabaseConfigured } from "@/lib/supabase/server";
import { compareHref, parseGoal, parseRefs, parseView, refKey, viewType } from "@/lib/compare/params";
import { recordCompareEvents } from "@/lib/compare/analytics";
import { fromCrawler } from "@/lib/telemetry";
import { MIN_ITEMS, type CompareItem } from "@/lib/compare/types";
import { getAdminSession } from "@/lib/admin/guard";
import { formatScenario, formatWeights, parseScenario, parseWeights } from "@/lib/compare/intelligence/request";
import { debugAllowed } from "@/lib/compare/intelligence/debug-gate";
import { loadCompareData, runCompareOn } from "@/lib/compare/intelligence/server/engine";
import { buildDebug } from "@/lib/compare/intelligence/server/debug";
import { Suspense } from "react";
import { MAX_ITEMS } from "@/lib/compare/types";
import { RecommendationsSkeleton, ToolModelRecommendations } from "@/components/recommend/recommendations";
import { RecommendationTracker } from "@/components/recommend/recommendation-tracker";
import { providerLogo } from "@/lib/models/provider-logo";

export const metadata: Metadata = {
  title: "Compare",
  description: "Put AI tools and models side by side and see what actually differs.",
};

/* Reads the session cookie, so it must never be prerendered. */
export const dynamic = "force-dynamic";

/*
  Compare.

  TWO COMPARISONS, ONE PAGE. The Tools tab compares products you subscribe to:
  plans, capabilities, platforms, integrations, privacy, reviews. The Models tab
  compares models you call through an API, laid out like OpenRouter's compare:
  context, output, price per token, modalities, parameters. They never share a
  table (D116). `?view=` picks the tab and `?items=` holds both tabs' items, so
  each tab keeps its selection while the other is showing.

  Everything below the builder is rendered on the server from the public record
  (D111), and every change the person makes is a new URL (D114).

  COMPARE INTELLIGENCE (compare_v1, 4BJ, guide 16). One engine run per request
  over the data the sections already read: key differences with their evidence,
  performance, a cost estimate from explicit assumptions, tradeoffs, and fit
  ONLY when a goal or weights are set (D161). It never ranks the items, names a
  winner or scores anything overall, and the columns keep the person's order.
*/

async function savedKeys(items: CompareItem[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (items.length === 0) return out;
  try {
    const user = await getCurrentUser();
    if (!user) return out;
    const db = await createClient();
    const toolIds = items.filter((i) => i.type === "tool").map((i) => i.id);
    const modelIds = items.filter((i) => i.type === "model").map((i) => i.id);
    const filters = [
      toolIds.length > 0 ? `tool_id.in.(${toolIds.join(",")})` : null,
      modelIds.length > 0 ? `model_id.in.(${modelIds.join(",")})` : null,
    ].filter(Boolean);
    /* The caller's own collections only, read under uci_select_auth. Ids here
       came from our own read of the catalogue, never from the URL. */
    const { data } = await db
      .from("user_collection_items")
      .select("tool_id, model_id, user_collections!inner(user_id, deleted_at)")
      .eq("user_collections.user_id", user.id)
      .is("user_collections.deleted_at", null)
      .or(filters.join(","));
    for (const r of (data as { tool_id: string | null; model_id: string | null }[] | null) ?? []) {
      if (r.tool_id) out.add(`tool:${r.tool_id}`);
      if (r.model_id) out.add(`model:${r.model_id}`);
    }
  } catch (err) {
    /* A save marker is a nicety. Its failure costs the bookmark fill, not the page. */
    console.error("[compare] saved state failed", err);
  }
  return out;
}

function toolSections(fit: boolean, mixed: boolean): SectionId[] {
  return [
    "summary",
    ...(fit ? (["fit"] as const) : []),
    ...(mixed ? (["mixed"] as const) : []),
    "differences",
    "pricing",
    "capabilities",
    "use-cases",
    "technical",
    "reviews",
    "tradeoffs",
    "privacy",
    "sources",
  ];
}

function modelSections(fit: boolean, mixed: boolean, chart: boolean): SectionId[] {
  return [
    "glance",
    ...(fit ? (["fit"] as const) : []),
    ...(mixed ? (["mixed"] as const) : []),
    "differences",
    "pricing",
    "cost",
    "performance",
    ...(chart ? (["tradeoff-chart"] as const) : []),
    "capabilities",
    "parameters",
    "benchmarks",
    "sources",
  ];
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ items?: string; a?: string; b?: string; goal?: string; view?: string; w?: string; scenario?: string; debug?: string }>;
}) {
  const params = await searchParams;
  const allRefs = parseRefs(params);
  const view = parseView(params.view, allRefs);
  /* This tab loads only its own kind. */
  const refs = allRefs.filter((r) => r.type === viewType(view));
  const toolCount = allRefs.filter((r) => r.type === "tool").length;
  const modelCount = allRefs.length - toolCount;
  const goal = parseGoal(params.goal);
  const weights = parseWeights(params.w);
  const scenario = parseScenario(params.scenario);
  const wParam = formatWeights(weights);
  const scenarioParam = formatScenario(scenario);
  const noun = view === "models" ? "model" : "tool";
  const nouns = view === "models" ? "models" : "tools";

  let signedIn = false;
  let userId: string | null = null;
  if (isSupabaseConfigured()) {
    const user = await getCurrentUser();
    signedIn = Boolean(user);
    userId = user?.id ?? null;
  }

  const data = await loadCompareData(refs.map(refKey).join(","));
  const comparison = data.comparison;
  const items = comparison.slots.flatMap((s) => (s.status === "ok" ? [s.item] : []));
  const saved = signedIn ? await savedKeys(items) : new Set<string>();
  const ready = items.length >= MIN_ITEMS;

  /* compare_v1. Tabs never mix (D116), so this tab's run refuses a mixed set. */
  const run = ready ? runCompareOn(data, { goal, weights, scenario, allowMixed: false }) : null;
  const result = run?.result ?? null;

  /* The tools and models panel (D162): only with a goal or weights, and only
     when the URL holds both kinds. Its own run over every item, shared
     dimensions only. */
  const wantsMixed = ready && (goal !== null || weights !== null) && toolCount > 0 && modelCount > 0;
  const mixedRun = wantsMixed ? runCompareOn(await loadCompareData(allRefs.map(refKey).join(",")), { goal, weights, scenario: null }) : null;
  const mixed = mixedRun?.result?.fit ? mixedRun.result : null;

  const debugRequested = params.debug === "1";
  const isAdmin = debugRequested && signedIn ? (await getAdminSession()) !== null : false;
  const debug = run && debugAllowed({ requested: debugRequested, signedIn, isAdmin }) ? buildDebug(run) : null;

  /* A crawler walking compare addresses is not a comparison anybody made: it
     wrote 1.1 million rows in 10 days (2026-11-20). The user agent check alone
     was not enough: crawlers with a browser user agent wrote 65,000 signed out
     rows on 2026-11-25 against 0 signed out rows from a real visitor action, so
     a server render records views for signed in people only. Only checked when
     there is something to record, so the prebuilt empty page never reads headers. */
  if (ready && userId && !(await fromCrawler())) {
    /* Not awaited: telemetry never holds up a render. */
    void recordCompareEvents({
      userId,
      itemCount: items.length,
      goal,
      signature: refs.map(refKey).join(","),
      events: items.map((i, position) => ({
        event: "comparison_viewed" as const,
        itemType: i.type,
        itemId: i.id,
        position,
      })),
    });
  }

  const slots: BuilderSlot[] = comparison.slots.map((s) =>
    s.status === "ok"
      ? {
          status: "ok",
          type: s.item.type,
          slug: s.item.slug,
          id: s.item.id,
          name: s.item.name,
          sublabel: s.item.type === "model" ? s.item.provider : (s.item.categories[0] ?? null),
          description: s.item.type === "tool" ? (s.item.tagline ?? s.item.description) : s.item.description,
          logoUrl: s.item.type === "tool" ? s.item.logoUrl : providerLogo(s.item.provider),
          href: s.item.href,
          saved: saved.has(`${s.item.type}:${s.item.id}`),
        }
      : { status: "unavailable", type: s.ref.type, slug: s.ref.slug, reason: s.reason },
  );

  const props: SectionProps = {
    items,
    attributes: comparison.attributes,
    benchmarks: comparison.benchmarks,
    health: comparison.health,
    goal,
    now: comparison.readAt,
  };

  const hasFit = Boolean(result?.fit);
  const nav: SectionId[] =
    view === "models" ? modelSections(hasFit, Boolean(mixed), Boolean(result?.pareto)) : toolSections(hasFit, Boolean(mixed));

  /* A starting point for an empty tab, built from real catalogue rows. It keeps
     whatever the other tab already holds. */
  const starter =
    view === "models"
      ? compareHref(
          [
            { type: "model", slug: "claude-opus-5-5" },
            { type: "model", slug: "claude-fable-5-1" },
            { type: "model", slug: "gpt-6-astra" },
            { type: "model", slug: "gpt-5-6-sol" },
            ...allRefs.filter((r) => r.type === "tool"),
          ],
          goal,
          "models",
        )
      : compareHref(
          [
            { type: "tool", slug: "claude" },
            { type: "tool", slug: "gemini" },
            { type: "tool", slug: "cursor" },
            ...allRefs.filter((r) => r.type === "model"),
          ],
          goal,
          "tools",
        );

  return (
    <AppShell banner={<AccountNotices />} adminLink={<AdminLink />} signedIn={signedIn}>
      <CompareProvider allRefs={allRefs} view={view} goal={goal} weights={wParam} scenario={scenarioParam} itemCount={items.length}>
        <Container className="py-6 sm:py-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 id="top" className="font-display text-[clamp(1.6rem,3vw,2.1rem)] font-semibold leading-tight">
                Compare
              </h1>
              <p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-muted">
                {view === "models"
                  ? "Put AI models side by side: context, output, price per token, modalities and what the API accepts."
                  : "Put AI tools side by side: plans and prices, what each one does, platforms, integrations and privacy."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ready ? (
                <CompareActions
                  signedIn={signedIn}
                  items={items.map((i) => ({ type: i.type, id: i.id, name: i.name }))}
                />
              ) : null}
              {/* Ask Celpare is always one tap away, not only at the bottom of a
                  long page. With a comparison it jumps to the question box under
                  the items; without one it opens Ask directly. */}
              <a
                href={ready ? "#ask" : "/ask"}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-transparent bg-primary px-4 text-sm font-medium text-on-primary transition-colors duration-200 ease-out hover:bg-primary-hover"
              >
                <SparkIcon className="size-4" />
                Ask Celpare
              </a>
            </div>
          </div>

          {/* The two comparisons. Each keeps its own selection in the URL. */}
          <nav aria-label="What to compare" className="mt-6 flex gap-1 border-b border-border">
            {(["tools", "models"] as const).map((v) => {
              const on = v === view;
              const count = v === "tools" ? toolCount : modelCount;
              return (
                <Link
                  key={v}
                  href={compareHref(allRefs, goal, v, { w: wParam, scenario: scenarioParam })}
                  aria-current={on ? "page" : undefined}
                  scroll={false}
                  className={cn(
                    "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-[15px] font-medium transition-colors duration-200 ease-out",
                    on ? "border-accent text-foreground" : "border-transparent text-muted hover:text-foreground",
                  )}
                >
                  {v === "tools" ? "Tools" : "Models"}
                  {count > 0 ? (
                    <span className="rounded-full bg-surface px-2 py-0.5 text-[12px] tabular-nums text-muted">
                      {count}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6">
            <CompareBuilder key={view} slots={slots} signedIn={signedIn} />
          </div>

          {ready ? (
            <div id="ask" className="mt-6 scroll-mt-24">
              <AskAboutComparison names={items.map((i) => i.name)} />
            </div>
          ) : null}
        </Container>

        {ready ? (
          <>
            {/* Jump links, sticky inside the main scroller. Ask Celpare is the
                last one, so it is reachable from anywhere on the page. */}
            <nav aria-label="Comparison sections" className="sticky top-0 z-10 border-y border-border bg-background">
              <Container>
                <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 py-2 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible">
                  {nav.map((id) => (
                    <li key={id} className="shrink-0">
                      <a
                        href={`#${id}`}
                        className="inline-flex min-h-9 items-center rounded-full px-3 text-[13px] text-muted transition-colors duration-200 ease-out hover:bg-surface hover:text-foreground"
                      >
                        {SECTION_LABELS[id]}
                      </a>
                    </li>
                  ))}
                  <li className="shrink-0">
                    <a
                      href="#ask"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors duration-200 ease-out hover:bg-surface"
                    >
                      <SparkIcon className="size-3.5" />
                      Ask Celpare
                    </a>
                  </li>
                </ul>
              </Container>
            </nav>

            <Container>
              {view === "models" ? (
                <ModelsView
                  {...props}
                  after={{
                    glance: result ? (
                      <>
                        <FitSection result={result} />
                        {mixed ? <MixedPanel result={mixed} /> : null}
                        <KeyDifferences result={result} />
                      </>
                    ) : null,
                    pricing: result ? (
                      <>
                        <CostSection result={result} />
                        <PerformanceSection result={result} items={items} />
                        <TradeoffChart result={result} />
                      </>
                    ) : null,
                  }}
                />
              ) : (
                <>
                  <SummarySection {...props} />
                  {result ? <FitSection result={result} /> : null}
                  {mixed ? <MixedPanel result={mixed} /> : null}
                  {result ? <KeyDifferences result={result} /> : null}
                  <PricingSection {...props} />
                  <CapabilitiesSection {...props} />
                  <UseCasesSection {...props} />
                  <TechnicalSection {...props} />
                  <ReviewsSection {...props} />
                  <TradeOffsSection {...props} />
                  <PrivacySection {...props} />
                  <SourcesSection {...props} />
                </>
              )}

              {debug ? <CompareDebugPanel debug={debug} /> : null}

              {/* 4BK: what else is worth adding. The engine suggests; nothing is
                  ranked, no column moves, and adding one is the person's choice. */}
              <Suspense fallback={<RecommendationsSkeleton title={`Other ${nouns} worth comparing`} />}>
                <ToolModelRecommendations
                  request={{
                    surface: "compare",
                    strategy: "contextual",
                    entityTypes: [noun],
                    seeds: items.map((i) => ({ type: i.type, id: i.id })),
                    limit: 4,
                    section: "worth-comparing",
                    debug: Boolean(debug),
                  }}
                  viewerId={userId}
                  signedIn={signedIn}
                  title={`Other ${nouns} worth comparing`}
                  blurb={`Close to the ${nouns} above. Suggestions, not a ranking.`}
                  addToComparison={(e) =>
                    refs.length >= MAX_ITEMS
                      ? null
                      : compareHref([...allRefs, { type: e.type, slug: e.slug }], goal, view, { w: wParam, scenario: scenarioParam })
                  }
                  debug={Boolean(debug)}
                />
              </Suspense>
              <RecommendationTracker />

              <div data-compare-section="end">
                <EndOfList
                  icon={<Scale className="size-5" aria-hidden />}
                  title="That is everything on record for these"
                  body="Anything marked Not recorded is a gap in Celpare's data, not a missing feature. Add another option, save this comparison, or ask Celpare to weigh them for what you need."
                >
                  <ButtonLink href="#ask" size="sm">
                    Ask Celpare
                  </ButtonLink>
                  <BackToTop size="sm" />
                </EndOfList>
              </div>
            </Container>
          </>
        ) : (
          <Container className="pb-12">
            <div className="mt-4 rounded-2xl border border-border p-6 text-center sm:p-10">
              <Scale className="mx-auto size-6 text-muted" aria-hidden />
              <p className="mt-3 font-display text-[18px] font-semibold">
                {view === "models" ? "Compare AI models" : "Compare AI tools"}
              </p>
              <p className="mx-auto mt-2 max-w-[52ch] text-[14px] leading-relaxed text-muted">
                {items.length === 1
                  ? `Add one more ${noun} to compare with ${items[0].name}.`
                  : `Select at least two ${nouns} to start comparing. You can also start from a search result or Explore, where each one has a Compare link.`}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <ButtonLink href={starter} variant="outline" size="sm">
                  {view === "models" ? "Try Opus 5.5, Fable 5.1, GPT-6 Astra and GPT-5.6 Sol" : "Try Claude, Gemini and Cursor"}
                </ButtonLink>
                <ButtonLink href="/ask" size="sm">
                  Not sure what to compare? Ask Celpare
                </ButtonLink>
              </div>
            </div>
          </Container>
        )}
      </CompareProvider>
    </AppShell>
  );
}
