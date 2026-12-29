import Link from "next/link";
import { CardSafety } from "@/components/billing/card-safety";
import {
  BadgeCheck,
  Code,
  Compass,
  FlaskConical,
  Rocket,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { SegmentedLinks } from "@/components/pricing/segmented-links";
import { PlanCard } from "@/components/pricing/plan-card";
import { resolvePlanAction } from "@/lib/pricing/action";
import { SponsoredAddon } from "@/components/pricing/sponsored-addon";
import {
  bestYearlyPercent,
  plansFor,
  type Audience,
  type Billing,
  type PricingPlan,
} from "@/lib/pricing/plans";

export const PLAN_ICONS: Record<Audience, LucideIcon[]> = {
  individual: [Compass, Zap, FlaskConical],
  developers: [Code, Rocket, BadgeCheck],
};

/*
  The audience switch, the billing switch, the three plan cards, the
  sponsored add on and the payments note. /pricing and /plans (phase PLANS)
  both render this, so the plans after login can never drift from the
  pricing page.

  All state is in the URL under `base` (?for=developers, ?billing=yearly),
  so it stays server rendered. The Developers tab shows only with Developer
  Mode on (D196); the caller has already decided the audience.
*/
export function planHref(
  base: string,
  a: Audience,
  b: Billing,
  /* The audience the page shows with no ?for= (/plans opens developers on theirs). */
  defaultAudience: Audience = "individual",
): string {
  const q = new URLSearchParams();
  if (a !== defaultAudience) q.set("for", a);
  if (b === "yearly") q.set("billing", "yearly");
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export function PlanPicker({
  base,
  audience,
  billing,
  isDeveloper,
  signedIn,
  currentId,
  defaultAudience = "individual",
  billingOpen = false,
}: {
  base: string;
  defaultAudience?: Audience;
  audience: Audience;
  billing: Billing;
  isDeveloper: boolean;
  signedIn: boolean;
  /* The plan this account is on for this audience; null when unknown. */
  currentId: string | null;
  /* Paid plans can be bought by card (phase CARD, isBillingOpen). */
  billingOpen?: boolean;
}) {
  const { plans } = plansFor(audience);
  const bestSaving = bestYearlyPercent(plans);
  const href = (a: Audience, b: Billing) => planHref(base, a, b, defaultAudience);

  const actionFor = (p: PricingPlan, index: number) =>
    resolvePlanAction({ plan: p, index, plans, signedIn, currentId, billingOpen });

  const purchase = (p: PricingPlan) => ({
    kind: audience === "developers" ? "developer" : "individual",
    plan: p.id,
    period: billing,
  });

  return (
    <>
      <div className="mt-8 flex flex-col items-center gap-3">
        {isDeveloper ? (
          <SegmentedLinks
            label="Plans for"
            items={[
              { href: href("individual", billing), label: "Individual", active: audience === "individual" },
              { href: href("developers", billing), label: "Developers", active: audience === "developers" },
            ]}
          />
        ) : null}
        <SegmentedLinks
          label="Billing"
          items={[
            { href: href(audience, "monthly"), label: "Monthly", active: billing === "monthly" },
            {
              href: href(audience, "yearly"),
              label: "Yearly",
              active: billing === "yearly",
              badge: bestSaving ? `Save up to ${bestSaving}%` : undefined,
            },
          ]}
        />
      </div>

      <div className="mx-auto mt-10 grid max-w-[1040px] gap-4 md:grid-cols-3">
        {plans.map((p, i) => (
          <PlanCard
            key={p.id}
            plan={p}
            icon={PLAN_ICONS[audience][i]}
            billing={billing}
            action={actionFor(p, i)}
            buy={purchase(p)}
          />
        ))}
      </div>

      {/* Per tool, with any developer plan (D204). */}
      {audience === "developers" ? <SponsoredAddon /> : null}

      <p
        id="payments-note"
        className="mx-auto mt-6 flex max-w-[1040px] items-center justify-center gap-2 text-center text-[13px] text-muted"
      >
        <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
        {billingOpen ? (
          <span>
            Pay by debit or credit card through SifaloPay. Prices in USD. Nothing renews automatically. Full refund
            within 24 hours. By paying you agree to the{" "}
            <Link href="/legal/paid-plans" className="underline underline-offset-2">
              Paid Plans Terms
            </Link>
            .
          </span>
        ) : (
          "Paid plans open soon. Prices in USD."
        )}
      </p>
      {billingOpen ? <CardSafety className="mx-auto mt-5 max-w-[640px]" /> : null}
    </>
  );
}
