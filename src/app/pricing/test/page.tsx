import type { Metadata } from "next";
import { SifaloTestPricing } from "@/components/pricing/sifalo-test-pricing";

export const metadata: Metadata = {
  title: "Pricing test | Celpare",
  description: "Preview of Celpare user and developer plans with the SifaloPay checkout flow.",
};

export default async function PricingTestPage({
  searchParams,
}: {
  searchParams: Promise<{ audience?: string; billing?: string; checkout?: string; complete?: string }>;
}) {
  const params = await searchParams;
  const audience = params.audience === "developers" ? "developers" : "individual";
  const billing = params.billing === "yearly" ? "yearly" : "monthly";
  return <SifaloTestPricing initialAudience={audience} initialBilling={billing} initialCheckout={params.checkout} initialComplete={params.complete === "1"} />;
}
