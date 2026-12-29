import { NextResponse, type NextRequest } from "next/server";
import { settlePayment, SettleError } from "@/lib/billing/settle";
import { isSid, sifaloConfigured, verifyPayment, verifyWebhook, webhookSecret } from "@/lib/billing/sifalopay";
import { hasServiceRole } from "@/lib/supabase/admin";

/*
  The SifaloPay webhook (phase CARD, D277), saved in their portal under
  Business, Webhooks as https://celpare.com/hooks/sifalopay.

  1. The body must carry a valid x-sifalo-signature, no older than 5 minutes.
  2. The payment is then asked for again with our own login (verify v2), and
     only that answer is used, so a replayed or crafted body cannot set the
     status, the amount or the order.
  3. billing_card_update is safe to repeat, so retries change nothing.

  It is the backup for a customer who closes the page after paying: coming back
  to Celpare settles the payment too. Answers 200 when handled or when a retry
  cannot help, 401 on a bad signature, 5xx only when a retry might work.
*/

export const dynamic = "force-dynamic";

/* The portal may check that the address answers before saving it. */
export function GET() {
  return NextResponse.json({ ok: true });
}

export async function POST(request: NextRequest) {
  const secret = webhookSecret();
  if (!sifaloConfigured() || !secret || !hasServiceRole()) {
    return NextResponse.json({ error: "not configured" }, { status: 503 });
  }

  const raw = await request.text();
  if (raw.length > 20_000) return NextResponse.json({ error: "too large" }, { status: 413 });
  const signed = verifyWebhook({
    raw,
    timestamp: request.headers.get("x-sifalo-timestamp"),
    signature: request.headers.get("x-sifalo-signature"),
    secret,
  });
  if (!signed) {
    console.warn("[billing] SifaloPay webhook with a bad signature refused");
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }

  let sid: unknown;
  try {
    sid = (JSON.parse(raw) as { sid?: unknown } | null)?.sid;
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  if (!isSid(sid)) return NextResponse.json({ ok: true, ignored: "no payment" });

  try {
    const payment = await verifyPayment({ sid });
    if (!payment || payment.sid !== sid) return NextResponse.json({ ok: true, ignored: "unknown payment" });
    const { result } = await settlePayment(payment);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    if (e instanceof SettleError && e.permanent) return NextResponse.json({ ok: true, ignored: "not a Celpare order" });
    console.error("[billing] SifaloPay webhook failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "try again" }, { status: 502 });
  }
}
