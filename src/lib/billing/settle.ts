import "server-only";
import { after } from "next/server";
import { activationEmailInfo, requestSummary } from "@/lib/billing/notify";
import { isRequestId, methodLabel, verifyPayment, type PayMode, type SifaloPayment } from "@/lib/billing/sifalopay";
import { emailBillingAlert, emailBillingCustomer } from "@/lib/email/dispatch";
import type { BillingAlertEvent } from "@/lib/email/messages";
import { trackAccount } from "@/lib/statsig/server";
import { createAdminClient } from "@/lib/supabase/admin";

/*
  Turns a payment SifaloPay confirmed into an active plan (phase CARD, D277).

  Three things lead here: the customer coming back from the payment page, the
  signed webhook, and a check before a new checkout is opened. Each passes only
  what verifyPayment() answered. billing_card_settle (service role) decides,
  and is safe to repeat, so whichever arrives first switches the plan on and
  the others change nothing and email nobody twice.
*/

export type SettleResult =
  | "activated"
  | "already_paid"
  | "pending"
  | "failed"
  | "mismatch"
  | "duplicate"
  | "not_activated"
  | "refunded"
  | "noted";

const ALERTS: Partial<Record<SettleResult, BillingAlertEvent>> = {
  activated: "paid",
  mismatch: "mismatch",
  duplicate: "duplicate",
  not_activated: "not_activated",
  refunded: "refunded",
};

export class SettleError extends Error {
  /* Permanent: asking again cannot help (unknown order, malformed answer). */
  constructor(message: string, readonly permanent: boolean) {
    super(message);
  }
}

export async function settlePayment(payment: SifaloPayment, mode: PayMode): Promise<{ requestId: string; result: SettleResult }> {
  const { data, error } = await createAdminClient().rpc("billing_card_settle", { p_payment: payment, p_test: mode === "test" });
  if (error) {
    console.error("[billing] billing_card_settle refused", payment.sid, error.code, error.message);
    throw new SettleError(error.message, error.code === "22023" || error.code === "P0002");
  }
  const out = data as { request_id: string; result: SettleResult };
  const alert = ALERTS[out.result];
  if (alert) after(() => tell(out.request_id, out.result, alert, payment));
  return { requestId: out.request_id, result: out.result };
}

/* Asks SifaloPay whether a checkout was paid. Null when it knows no payment. */
export async function settleOrder(requestId: string, mode: PayMode): Promise<SettleResult | null> {
  const payment = await verifyPayment({ orderId: requestId }, mode);
  if (!payment) return null;
  /* The lookup was by our order id; never apply an answer about another one. */
  if (!isRequestId(payment.order_id) || payment.order_id.toLowerCase() !== requestId.toLowerCase()) {
    throw new SettleError("answer is about another order", true);
  }
  return (await settlePayment(payment, mode)).result;
}

/* A payment that names no Celpare order. Only a successful one is worth a person's time. */
export async function alertUnmatched(claimedOrder: string, payment: SifaloPayment) {
  console.error("[billing] SifaloPay payment names no Celpare order", payment.sid);
  if (payment.status !== "success" || payment.code !== 601) return;
  await tell(claimedOrder, "mismatch", "mismatch", payment);
}

async function tell(requestId: string, result: SettleResult, event: BillingAlertEvent, payment: SifaloPayment) {
  const s = await requestSummary(requestId);
  if (!s) return;
  await emailBillingAlert({
    ...s.email,
    event,
    billingName: s.row.billing_name,
    billingEmail: s.row.billing_email,
    country: s.row.country,
    requestId,
    paymentId: payment.sid,
    paid: payment.amount ? `${payment.amount} ${payment.currency ?? ""}, ${methodLabel(payment.payment_type)}`.trim() : undefined,
  });
  if (result !== "activated") return;

  if (s.row.user_id && !s.row.is_test) {
    /* Statsig (D264): revenue, in US dollars, once per activated request. */
    await trackAccount("purchase", {
      userId: s.row.user_id,
      country: s.row.country,
      value: s.row.amount_cents / 100,
      metadata: { kind: s.row.kind, plan: s.row.plan, period: s.row.period, method: methodLabel(payment.payment_type) },
    });
  }
  const { data: r } = await createAdminClient()
    .from("billing_requests")
    .select("subscription_id")
    .eq("id", requestId)
    .maybeSingle<{ subscription_id: string | null }>();
  const info = r?.subscription_id ? await activationEmailInfo(requestId, r.subscription_id) : null;
  if (info) await emailBillingCustomer(info.userId, "activated", info.email);
}
