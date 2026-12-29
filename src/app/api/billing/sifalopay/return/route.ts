import { after, NextResponse, type NextRequest } from "next/server";
import { alertUnmatched, settleOrder, settlePayment, type SettleResult } from "@/lib/billing/settle";
import { isRequestId, isSid, verifyPayment, type PayMode } from "@/lib/billing/sifalopay";
import { siteUrl } from "@/lib/email/layout";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";

/*
  Where SifaloPay sends the customer after the payment page (phase CARD, D277):
  ?order_id=<request>&sid=<payment>.

  Nothing in the address is believed. The sid is looked up with our own login,
  the order comes from that answer, and only a confirmed payment for the full
  price switches a plan on. No session is needed for that, and the answer shows
  nothing: everyone is sent to /settings/billing, which reads their own rows.
*/

export const dynamic = "force-dynamic";

const NOTICE: Record<SettleResult, string> = {
  activated: "paid",
  already_paid: "paid",
  noted: "paid",
  refunded: "paid",
  pending: "pending",
  failed: "failed",
  mismatch: "review",
  duplicate: "review",
  not_activated: "review",
};

export async function GET(request: NextRequest) {
  const go = (notice: string) => {
    const res = NextResponse.redirect(`${siteUrl("/settings/billing")}?checkout=${notice}`, 303);
    res.headers.set("cache-control", "no-store");
    return res;
  };

  const orderId = request.nextUrl.searchParams.get("order_id");
  const sid = request.nextUrl.searchParams.get("sid");
  if (!isRequestId(orderId)) return go("failed");
  if (!hasServiceRole()) return go("pending");

  /* Only for a checkout that exists, so a made up address costs no call out. */
  const { data: known, error } = await createAdminClient()
    .from("billing_requests")
    .select("id, is_test")
    .eq("id", orderId)
    .eq("provider", "sifalopay")
    .maybeSingle<{ id: string; is_test: boolean }>();
  if (error) return go("pending");
  if (!known) return go("failed");
  const mode: PayMode = known.is_test ? "test" : "live";

  try {
    if (isSid(sid)) {
      const payment = await verifyPayment({ sid }, mode);
      if (!payment) return go("failed");
      if (!isRequestId(payment.order_id)) {
        /* Real money we cannot tie to a checkout. The order in the address is
           the customer's word, so it goes to a person and switches nothing on. */
        after(() => alertUnmatched(orderId, payment));
        return go("review");
      }
      return go(NOTICE[(await settlePayment(payment, mode)).result]);
    }
    const result = await settleOrder(orderId, mode);
    return go(result ? NOTICE[result] : "cancelled");
  } catch (e) {
    /* Not known is not "not paid": say we are checking, and the webhook or the
       next look at the billing page settles it. */
    console.error("[billing] SifaloPay return could not be settled", orderId, e instanceof Error ? e.message : e);
    return go("pending");
  }
}
