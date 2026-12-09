import { NextResponse } from "next/server";

const STAGING_GATEWAY = "https://spay-api.sifalo.net/gateway/";
const STAGING_CHECKOUT = "https://pay.sifalo.net/checkout/";

const PLANS = {
  pro: { monthly: 799, yearly: 799 * 12 },
  premium: { monthly: 1999, yearly: 1999 * 12 },
  elite: { monthly: 5000, yearly: 5000 * 12 },
} as const;

type PlanId = keyof typeof PLANS;
type Billing = keyof (typeof PLANS)["pro"];

export async function POST(request: Request) {
  const apiUser = process.env.SIFALO_API_USER;
  const apiKey = process.env.SIFALO_API_KEY;

  if (!apiUser || !apiKey) {
    return NextResponse.json(
      { error: "SifaloPay staging is not configured in this environment." },
      { status: 503 },
    );
  }

  const form = await request.formData();
  const plan = String(form.get("plan") ?? "");
  const billing = String(form.get("billing") ?? "monthly");

  if (!(plan in PLANS) || (billing !== "monthly" && billing !== "yearly")) {
    return NextResponse.json({ error: "Invalid pricing plan." }, { status: 400 });
  }

  const amountCents = PLANS[plan as PlanId][billing as Billing];
  const orderId = `CELPARE-${crypto.randomUUID()}`;
  const origin = new URL(request.url).origin;
  const returnUrl = `${origin}/pricing/test/return?order_id=${encodeURIComponent(orderId)}`;

  const response = await fetch(STAGING_GATEWAY, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${apiUser}:${apiKey}`)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: (amountCents / 100).toFixed(2),
      gateway: "checkout",
      currency: "USD",
      order_id: orderId,
      return_url: returnUrl,
      webhook_url: process.env.SIFALO_WEBHOOK_URL ?? "https://localhost:3000/hooks/sifalopay",
    }),
    signal: AbortSignal.timeout(120_000),
  });

  const payload = await response.json().catch(() => null) as { key?: string; token?: string; error?: string } | null;

  if (!response.ok || !payload?.key || !payload.token) {
    return NextResponse.json(
      { error: payload?.error ?? "SifaloPay staging could not create a checkout session." },
      { status: 502 },
    );
  }

  const checkoutUrl = new URL(STAGING_CHECKOUT);
  checkoutUrl.searchParams.set("key", payload.key);
  checkoutUrl.searchParams.set("token", payload.token);
  return NextResponse.redirect(checkoutUrl, 303);
}
