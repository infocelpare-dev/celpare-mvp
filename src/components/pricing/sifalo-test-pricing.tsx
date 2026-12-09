"use client";

import { Check, CreditCard, LockKeyhole, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatUsd, type PricingPlan } from "@/lib/pricing/plans";

const USER_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Explore Celpare and find the right tool.",
    monthlyCents: 0,
    features: ["Ask Celpare", "View tool pages", "Community access", "Trending tools", "Watch videos", "Save up to 5 tools", "Recently viewed: last 5", "Basic recommendations"],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For people who choose tools every week.",
    monthlyCents: 799,
    yearlyCents: 799 * 12,
    includesFrom: "Free",
    features: ["More messages", "Save up to 15 tools", "10 collections of tools", "Advanced filters", "Advanced tool comparison", "Priority recommendations", "Pick of the Week"],
  },
  {
    id: "premium",
    name: "Premium",
    tagline: "For deeper research and larger tasks.",
    monthlyCents: 1999,
    yearlyCents: 1999 * 12,
    includesFrom: "Pro",
    features: ["Research mode access", "Unlimited tools saved", "Premium-only Verify", "Larger tasks", "Exclusive AI ranking", "Premium analytics for tools", "Unlimited collections"],
  },
];

const DEVELOPER_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Perfect for getting started.",
    monthlyCents: 0,
    features: ["Submit up to 2 AI tools", "Basic tool listing", "Up to 10 promotional videos", "Basic performance analytics", "Developer badge", "Community access"],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For developers looking to grow their audience.",
    monthlyCents: 2000,
    yearlyCents: 2000 * 12,
    includesFrom: "Free",
    bestFor: "Solo developers and small teams",
    features: ["Submit up to 5 AI tools", "Up to 10 videos per tool", "Featured in category pages", "Higher visibility in search results", "Advanced analytics", "Priority placement in listings", "Developer insights dashboard"],
  },
  {
    id: "elite",
    name: "Developer Elite",
    tagline: "Maximum reach and exposure.",
    monthlyCents: 5000,
    yearlyCents: 5000 * 12,
    includesFrom: "Pro",
    bestFor: "Companies that want maximum reach and exposure.",
    features: ["Verified developer and tool badge", "Unlimited promotional content", "Top search priority", "Social media promotion opportunities", "Faster approval queue", "Early access to new features", "Advanced analytics", "Priority customer support"],
  },
];

const audienceCopy = {
  individual: {
    label: "For users",
    title: "Choose the right AI tool, faster",
    body: "Ask Celpare, compare tools, and get a better match for the work in front of you.",
    plans: USER_PLANS,
  },
  developers: {
    label: "For developers",
    title: "Put your AI tools in front of the right people",
    body: "List, grow, and understand how people discover your AI products on Celpare.",
    plans: DEVELOPER_PLANS,
  },
} as const;

type Audience = keyof typeof audienceCopy;
type Billing = "monthly" | "yearly";

export function SifaloTestPricing({
  initialAudience = "individual",
  initialBilling = "monthly",
  initialCheckout,
  initialComplete = false,
}: {
  initialAudience?: Audience;
  initialBilling?: Billing;
  initialCheckout?: string;
  initialComplete?: boolean;
}) {
  const initialPlans = audienceCopy[initialAudience].plans;
  const [audience, setAudience] = useState<Audience>(initialAudience);
  const [billing, setBilling] = useState<Billing>(initialBilling);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(
    initialPlans.find((plan) => plan.id === initialCheckout) ?? null,
  );
  const content = audienceCopy[audience];

  const href = (next: { audience?: Audience; billing?: Billing; checkout?: string; complete?: boolean }) => {
    const params = new URLSearchParams();
    params.set("audience", next.audience ?? audience);
    params.set("billing", next.billing ?? billing);
    if (next.checkout) params.set("checkout", next.checkout);
    if (next.complete) params.set("complete", "1");
    return `/pricing/test?${params.toString()}`;
  };

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground sm:px-6 sm:py-16">
      <div className="mx-auto max-w-[1120px]">
        <div className="mx-auto max-w-[720px] text-center">
          <p className="text-sm font-medium text-muted">Celpare pricing test</p>
          <h1 className="mt-4 text-[clamp(2.3rem,6vw,4.5rem)] font-medium leading-[1.02] tracking-[-0.055em]">Plans for the way you use Celpare.</h1>
          <p className="mx-auto mt-5 max-w-[600px] text-base leading-relaxed text-muted sm:text-lg">Start free. Upgrade when Celpare becomes part of your regular workflow.</p>
        </div>

        <div className="mx-auto mt-10 flex w-fit rounded-full border border-border bg-elevated p-1" role="tablist" aria-label="Pricing audience">
          {(["individual", "developers"] as const).map((item) => (
            <a key={item} href={href({ audience: item })} role="tab" aria-selected={audience === item} onClick={() => setAudience(item)} className={`rounded-full px-5 py-2.5 text-sm transition-colors ${audience === item ? "bg-foreground text-background" : "text-muted hover:text-foreground"}`}>
              {audienceCopy[item].label}
            </a>
          ))}
        </div>

        <section className="mt-12" aria-labelledby="test-pricing-heading">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-muted">{content.label}</p>
              <h2 id="test-pricing-heading" className="mt-2 text-3xl font-medium tracking-[-0.035em] sm:text-4xl">{content.title}</h2>
              <p className="mt-3 max-w-[620px] text-[15px] leading-relaxed text-muted">{content.body}</p>
            </div>
            <div className="flex w-fit rounded-full border border-border p-1" aria-label="Billing period">
              {(["monthly", "yearly"] as const).map((period) => (
                <a key={period} href={href({ billing: period })} onClick={() => setBilling(period)} className={`rounded-full px-4 py-2 text-sm capitalize transition-colors ${billing === period ? "bg-accent text-on-accent" : "text-muted hover:text-foreground"}`}>
                  {period}{period === "yearly" ? " · save" : ""}
                </a>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {content.plans.map((plan, index) => <TestPlanCard key={`${audience}-${plan.id}`} plan={plan} billing={billing} featured={index === 1} checkoutHref={href({ checkout: plan.id })} onSelect={() => setSelectedPlan(plan)} />)}
          </div>
        </section>

        <div className="mt-10 rounded-2xl border border-dashed border-border bg-elevated/50 px-5 py-4 text-sm text-muted"><span className="font-medium text-foreground">Test mode.</span> The checkout below does not create a Sifalo invoice and cannot charge a card. It is only the UI and flow preview.</div>
      </div>

      {selectedPlan ? <TestCheckout plan={selectedPlan} billing={billing} initialComplete={initialComplete} onClose={() => setSelectedPlan(null)} /> : null}
    </main>
  );
}

function TestPlanCard({ plan, billing, featured, checkoutHref, onSelect }: { plan: PricingPlan; billing: Billing; featured: boolean; checkoutHref: string; onSelect: () => void }) {
  const paid = plan.monthlyCents > 0;
  const price = billing === "yearly" ? plan.yearlyCents ?? plan.monthlyCents * 12 : plan.monthlyCents;
  const suffix = paid ? (billing === "yearly" ? "/year" : "/month") : "forever";

  return (
    <article className={`relative flex flex-col rounded-3xl border p-6 sm:p-7 ${featured ? "border-foreground bg-elevated shadow-xl shadow-black/5" : "border-border"}`}>
      {featured ? <span className="absolute right-5 top-5 rounded-full bg-foreground px-2.5 py-1 text-xs text-background">Popular</span> : null}
      <h3 className="text-2xl font-medium tracking-[-0.03em]">{plan.name}</h3>
      <p className="mt-2 min-h-10 text-sm leading-relaxed text-muted">{plan.tagline}</p>
      <p className="mt-7 flex items-baseline gap-2"><span className="text-4xl font-medium tracking-[-0.04em]">{formatUsd(price)}</span><span className="text-sm text-muted">USD {suffix}</span></p>
      {paid ? <a href={checkoutHref} onClick={onSelect} className={`mt-7 inline-flex h-11 w-full items-center justify-center rounded-full px-6 text-[15px] font-medium transition-colors ${featured ? "bg-primary text-on-primary hover:bg-primary-hover" : "border border-border hover:bg-elevated"}`}>Test checkout · {plan.name}</a> : <Button type="button" variant="outline" className="mt-7 w-full" onClick={onSelect}>Get started free</Button>}
      <hr className="my-6 border-border" />
      {plan.includesFrom ? <p className="mb-3 text-sm font-medium">Everything in {plan.includesFrom}, plus:</p> : null}
      <ul className="space-y-3">{plan.features.map((feature) => <li key={feature} className="flex gap-3 text-sm leading-relaxed"><Check className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{feature}</span></li>)}</ul>
      {plan.bestFor ? <p className="mt-auto pt-6 text-xs text-muted"><span className="font-medium text-foreground">Best for:</span> {plan.bestFor}</p> : null}
    </article>
  );
}

function TestCheckout({ plan, billing, initialComplete, onClose }: { plan: PricingPlan; billing: Billing; initialComplete: boolean; onClose: () => void }) {
  const [done, setDone] = useState(initialComplete);
  const amount = billing === "yearly" ? plan.yearlyCents ?? plan.monthlyCents * 12 : plan.monthlyCents;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="test-checkout-title">
      <div className="max-h-[92vh] w-full max-w-[500px] overflow-y-auto rounded-t-3xl bg-background p-6 shadow-2xl sm:rounded-3xl sm:p-8">
        <div className="flex items-start justify-between gap-4"><div><p className="text-sm text-muted">SifaloPay staging preview</p><h2 id="test-checkout-title" className="mt-1 text-2xl font-medium tracking-[-0.03em]">Confirm and pay</h2></div><button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-elevated hover:text-foreground" aria-label="Close checkout"><X className="size-5" /></button></div>
        {done ? <div className="mt-8 rounded-2xl border border-border bg-elevated p-5"><p className="font-medium">Test checkout created</p><p className="mt-2 text-sm leading-relaxed text-muted">This is only a local UI simulation. The next implementation step will create a real Sifalo staging checkout after the server credentials and webhook secret are configured.</p><Button type="button" className="mt-5 w-full" onClick={onClose}>Back to pricing</Button></div> : <>
          <div className="mt-7 flex items-end justify-between border-b border-border pb-5"><div><p className="font-medium">Celpare {plan.name}</p><p className="mt-1 text-sm text-muted">{billing === "yearly" ? "Yearly plan" : "Monthly plan"}</p></div><p className="text-2xl font-medium">{formatUsd(amount)}</p></div>
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-foreground bg-elevated p-4"><CreditCard className="size-5" /><div><p className="text-sm font-medium">Debit or credit card</p><p className="mt-1 text-xs text-muted">Visa or Mastercard through SifaloPay hosted checkout</p></div></div>
          <form action="/api/billing/sifalo/start" method="post" className="mt-6 space-y-4"><input type="hidden" name="plan" value={plan.id} /><input type="hidden" name="billing" value={billing} /><label className="block text-sm"><span className="mb-2 block font-medium">Email for receipt</span><input name="receiptEmail" type="email" placeholder="you@example.com" className="h-11 w-full rounded-xl border border-border bg-background px-3 outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" /></label><label className="block text-sm"><span className="mb-2 block font-medium">Name on card</span><input type="text" placeholder="Your name" autoComplete="cc-name" className="h-11 w-full rounded-xl border border-border bg-background px-3 outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" /></label><div className="space-y-2"><span className="block text-sm font-medium">Card details</span><div className="rounded-xl"><input type="text" inputMode="numeric" placeholder="Card number" autoComplete="cc-number" className="h-11 w-full rounded-t-xl border border-border bg-background px-3 outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" /><div className="-mt-px flex"><input type="text" inputMode="numeric" placeholder="MM / YY" autoComplete="cc-exp" className="h-11 min-w-0 flex-1 rounded-bl-xl border border-border bg-background px-3 outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" /><input type="text" inputMode="numeric" placeholder="CVC" autoComplete="cc-csc" className="-ml-px h-11 min-w-0 flex-1 rounded-br-xl border border-border bg-background px-3 outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring" /></div></div></div><p className="rounded-xl bg-elevated px-3 py-3 text-xs leading-relaxed text-muted">Card fields are never sent to Celpare. SifaloPay’s hosted checkout collects the actual card details and any 3-D Secure confirmation.</p><button type="submit" className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-6 text-[15px] font-medium text-on-primary transition-colors hover:bg-primary-hover">Continue to SifaloPay card checkout</button><p className="flex items-center justify-center gap-2 text-center text-xs text-muted"><LockKeyhole className="size-3.5" /> Staging mode · use SifaloPay’s test card</p></form>
        </>}
      </div>
    </div>
  );
}
