"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { adminActionSession } from "@/lib/admin/guard";
import type { AdminState } from "@/lib/admin/action-state";
import type { Capability } from "@/lib/admin/capabilities";
import {
  BILLING_KINDS,
  BILLING_PERIODS,
  isOnSale,
  isPaidPlan,
  periodsFor,
  type BillingKind,
  type BillingPeriod,
} from "@/lib/billing/catalog";
import { activationEmailInfo, requestSummary } from "@/lib/billing/notify";
import { settleOrder } from "@/lib/billing/settle";
import { createCheckout, isRequestId, isSifaloCheckoutUrl, sifaloConfigured, type PayMode } from "@/lib/billing/sifalopay";
import { emailBillingCustomer, emailBillingPaymentLink } from "@/lib/email/dispatch";
import { siteUrl } from "@/lib/email/layout";
import { track } from "@/lib/statsig/server";
import { createAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { arePaidPlansOn, isBillingOpen } from "@/lib/platform/settings";

/*
  Billing actions (phase CARD, D277; crypto, D256, and Payoneer, D239, are gone).

  Every write is a database function that checks who is calling and moves a
  request one allowed step (migrations billing_manual_v1, card_billing_v1).
  These actions only check the plan asked for, call that function, open the SifaloPay
  page, and explain refusals in plain words. Nothing here decides a price, a
  status or who may act: the database does. A payment counts only when
  SifaloPay confirms it to our server (lib/billing/settle.ts).
*/

export type BillingFormState = {
  status: "idle" | "success" | "error";
  message: string;
};

const buySchema = z
  .object({
    kind: z.enum(BILLING_KINDS),
    plan: z.string().trim().min(1).max(40),
    period: z.enum(BILLING_PERIODS),
    toolId: z.string().uuid().optional(),
    test: z.literal("on").optional(),
  })
  .refine((v) => isPaidPlan(v.kind, v.plan) && periodsFor(v.kind).includes(v.period))
  .refine((v) => (v.kind === "sponsorship") === Boolean(v.toolId));

function explainCheckout(message: string): string {
  if (message.includes("request_already_open"))
    return "A payment for this plan is already on its way. Wait for it to confirm, or see your billing page.";
  if (message.includes("developer_required"))
    return "Developer plans and sponsorship need a developer account. Turn on Developer Mode and accept the developer terms first.";
  if (message.includes("tool_not_eligible")) return "Only your own approved tools can be sponsored.";
  if (message.includes("too_many_requests")) return "Too many checkouts today. Try again tomorrow.";
  if (message.includes("invalid_plan")) return "That plan is not available.";
  if (message.includes("not_authorised")) return "Sign in to buy a plan.";
  return "We could not start the payment. Try again in a moment.";
}

/* Buying and renewing are the same tap: paying for the plan you are on adds a
   period after its end date (billing_activate). */
export async function buyPlan(_prev: BillingFormState, formData: FormData): Promise<BillingFormState> {
  const parsed = buySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "That plan is not available." };
  const v = parsed.data;
  const mode: PayMode = v.test ? "test" : "live";
  if (!isSupabaseConfigured() || !hasServiceRole() || !sifaloConfigured(mode)) {
    return {
      status: "error",
      message: v.test ? "Add the SIFALO_TEST_ keys on this server first." : "Payments are not switched on yet. Try again later.",
    };
  }
  /* Paid plans paused (D271): only a sponsorship. The database refuses too. */
  if (!isOnSale(v.kind, await arePaidPlansOn())) {
    return { status: "error", message: "Paid plans are paused right now. Everything on Celpare is free in the meantime." };
  }
  if (!(await isBillingOpen())) {
    return { status: "error", message: "Payments are not switched on yet. Try again later." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Sign in to buy a plan." };

  /* Paid already, but the page was closed before coming back and the webhook
     has not arrived? Then switch that on instead of charging twice. */
  const { data: open, error: openError } = await supabase
    .from("billing_requests")
    .select("id, tool_id, is_test")
    .eq("user_id", user.id)
    .eq("kind", v.kind)
    .eq("provider", "sifalopay")
    .eq("status", "awaiting_payment")
    .limit(5)
    .returns<{ id: string; tool_id: string | null; is_test: boolean }[]>();
  if (openError) return { status: "error", message: CANNOT_OPEN };
  for (const o of open ?? []) {
    if ((o.tool_id ?? null) !== (v.toolId ?? null)) continue;
    const stop = await alreadyPaying(o.id, o.is_test ? "test" : "live");
    if (stop) return finish(stop);
  }

  /* The request is created as the person, so RLS and the definer function's own
     checks decide whether they may buy this; the price comes from the database. */
  const { data: requestId, error } = await supabase.rpc("billing_buy", {
    p_kind: v.kind,
    p_plan: v.plan,
    p_period: v.period,
    p_tool_id: v.toolId ?? null,
    p_test: mode === "test",
  });
  if (error || typeof requestId !== "string") {
    if (error) console.error("[billing] checkout refused", error.message);
    return { status: "error", message: explainCheckout(error?.message ?? "") };
  }
  return openCheckout(user.id, requestId);
}

/* Continue to payment, on an unpaid checkout in /settings/billing. The payment
   page expires, so a fresh one is opened each time. */
export async function continueCheckout(_prev: BillingFormState, formData: FormData): Promise<BillingFormState> {
  if (!isSupabaseConfigured() || !hasServiceRole() || !(await isBillingOpen())) {
    return { status: "error", message: "Payments are not switched on yet. Try again later." };
  }
  const requestId = formData.get("requestId");
  if (!isRequestId(requestId)) return { status: "error", message: CANNOT_OPEN };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Sign in to finish paying." };

  const { data: row } = await supabase
    .from("billing_requests")
    .select("id, is_test")
    .eq("id", requestId)
    .eq("user_id", user.id)
    .eq("provider", "sifalopay")
    .eq("status", "awaiting_payment")
    .maybeSingle<{ id: string; is_test: boolean }>();
  if (!row) return { status: "error", message: "This checkout is closed. Reload the page to see where it stands." };

  const stop = await alreadyPaying(requestId, row.is_test ? "test" : "live");
  if (stop) return finish(stop);
  return openCheckout(user.id, requestId);
}

const CANNOT_OPEN = "The payment page could not be opened. Nothing was charged. Try again in a minute.";

/* Whether money is already in or on its way for a checkout. When SifaloPay
   cannot be asked, no new payment page is opened either. */
async function alreadyPaying(requestId: string, mode: PayMode): Promise<"paid" | "pending" | "review" | "unknown" | null> {
  try {
    const result = await settleOrder(requestId, mode);
    if (result === null || result === "failed") return null;
    if (result === "pending") return "pending";
    return result === "activated" || result === "already_paid" ? "paid" : "review";
  } catch (e) {
    console.error("[billing] SifaloPay check failed", requestId, e instanceof Error ? e.message : e);
    return "unknown";
  }
}

function finish(state: "paid" | "pending" | "review" | "unknown"): BillingFormState {
  if (state === "unknown") return { status: "error", message: CANNOT_OPEN };
  revalidatePath("/settings/billing");
  redirect(`/settings/billing?checkout=${state}`);
}

/* The row is read back through the person's own session, so this can only ever
   open a page for a checkout of theirs, at the price the database set. */
async function openCheckout(userId: string, requestId: string): Promise<BillingFormState> {
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("billing_requests")
    .select("amount_cents, kind, plan, period, is_test")
    .eq("id", requestId)
    .eq("user_id", userId)
    .maybeSingle<{ amount_cents: number; kind: BillingKind; plan: string; period: BillingPeriod; is_test: boolean }>();
  if (!row) return { status: "error", message: CANNOT_OPEN };

  let paymentUrl: string;
  try {
    paymentUrl = await createCheckout(
      { requestId, amountCents: row.amount_cents, origin: siteUrl("") },
      row.is_test ? "test" : "live",
    );
  } catch (e) {
    console.error("[billing] SifaloPay checkout failed", e instanceof Error ? e.message : e);
    return { status: "error", message: CANNOT_OPEN };
  }
  if (!isSifaloCheckoutUrl(paymentUrl)) return { status: "error", message: CANNOT_OPEN };

  revalidatePath("/settings/billing");
  /* Statsig (D264): the first step of the paid funnel; purchase comes from settle.ts. */
  if (!row.is_test) {
    await track("checkout_started", {
      userId,
      value: row.amount_cents / 100,
      metadata: { kind: row.kind, plan: row.plan, period: row.period },
    });
  }
  redirect(paymentUrl);
}

/* ------------------------------------------------------------------ admin */

function explainAdmin(message: string): string {
  if (message.includes("not_authorised")) return "Your role does not allow that.";
  if (message.includes("invalid_transition")) return "This request has moved on since the page loaded. Reload it.";
  if (message.includes("reason_required")) return "Give a reason. The customer sees it.";
  if (message.includes("not_activatable")) return "Only a paid request that is not yet active can be activated.";
  if (message.includes("invoice_not_paid")) return "This payment has not finished yet.";
  if (message.includes("account_gone")) return "That account was deleted, so there is nothing to activate.";
  if (message.includes("developer_not_found")) return "That account has no developer profile any more.";
  if (message.includes("request_not_found")) return "That request no longer exists.";
  return "That did not work. Try again, and check the audit log if it repeats.";
}

const id = z.string().uuid("That is not a valid request.");

async function adminStep(
  capability: Capability,
  rpc: string,
  args: Record<string, unknown>,
  requestId: string,
  success: string,
): Promise<{ state: AdminState; result?: unknown }> {
  const gate = await adminActionSession(capability);
  if (!gate.ok) return { state: { status: "error", message: gate.message } };
  const { data, error } = await gate.session.db.rpc(rpc, args);
  if (error) {
    console.error(`[billing] ${rpc} refused`, error.message);
    return { state: { status: "error", message: explainAdmin(error.message) } };
  }
  revalidatePath("/admin/billing");
  revalidatePath(`/admin/billing/${requestId}`);
  return { state: { status: "success", message: success }, result: data };
}

/* Closes a checkout that will not complete. */
export async function billingReject(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const p = z
    .object({
      requestId: id,
      reason: z.string().trim().min(3, "Give a reason. The customer sees it.").max(1000),
    })
    .safeParse(Object.fromEntries(formData));
  if (!p.success) return { status: "error", message: p.error.issues[0].message };
  const { state } = await adminStep(
    "billing.manage",
    "admin_billing_reject",
    { p_id: p.data.requestId, p_reason: p.data.reason },
    p.data.requestId,
    "Request closed.",
  );
  return state;
}

/*
  Emails the customer a reminder to finish an unpaid checkout (D262), from
  billing@celpare.com to the account's own sign in address. The email links to
  /settings/billing, where Continue to payment opens a fresh SifaloPay page; it
  never carries a payment link itself.
*/
export async function billingSendPaymentLink(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const p = id.safeParse(formData.get("requestId"));
  if (!p.success) return { status: "error", message: p.error.issues[0].message };
  const gate = await adminActionSession("billing.manage");
  if (!gate.ok) return { status: "error", message: gate.message };
  if (!hasServiceRole() || !sifaloConfigured()) {
    return { status: "error", message: "Payments are not switched on on this server (SifaloPay keys missing)." };
  }

  const { data: r } = await gate.session.db
    .from("billing_requests")
    .select("id, user_id, status, is_test")
    .eq("provider", "sifalopay")
    .eq("id", p.data)
    .maybeSingle<{ id: string; user_id: string | null; status: string; is_test: boolean }>();
  if (!r) return { status: "error", message: "That request no longer exists." };
  if (r.status !== "awaiting_payment") {
    return {
      status: "error",
      message: "Only an unpaid checkout can be sent. A closed one cannot be reopened: the customer starts again from the pricing page.",
    };
  }

  const admin = createAdminClient();
  /* Do not chase somebody who has paid. */
  try {
    const result = await settleOrder(r.id, r.is_test ? "test" : "live");
    if (result && result !== "failed") {
      revalidatePath(`/admin/billing/${r.id}`);
      return { status: "success", message: "SifaloPay already has a payment for this checkout. Reload to see it. No email was sent." };
    }
  } catch (e) {
    console.error("[billing] SifaloPay check failed", e instanceof Error ? e.message : e);
    return { status: "error", message: "SifaloPay could not be asked about this checkout, so nothing was sent. Try again in a minute." };
  }

  const summary = await requestSummary(r.id);
  if (!summary) return { status: "error", message: "That request no longer exists." };
  const sent = await emailBillingPaymentLink(r.user_id, summary.email);

  await admin.rpc("admin_audit", {
    p_action: "billing.payment_link_sent",
    p_entity_type: "billing_request",
    p_entity_id: r.id,
    p_entity_label: summary.row.billing_email,
    p_reason: null,
    p_before: null,
    p_after: { result: sent.result, by: gate.session.userId, by_username: gate.session.username },
  });
  revalidatePath(`/admin/billing/${r.id}`);

  if (sent.result === "sent") return { status: "success", message: `Sent from billing@celpare.com to ${sent.to}.` };
  if (sent.result === "no_address") return { status: "error", message: "This account has no email address, so nothing was sent." };
  if (sent.result === "skipped") return { status: "error", message: "Email is not set up on this server (RESEND_API_KEY), so nothing was sent." };
  return { status: "error", message: "The email did not send. Try again in a minute." };
}

/* A confirmed payment activates on its own. This is the safety net for a paid
   request that did not (billing_card_update answered not_activated). */
export async function billingActivate(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const p = id.safeParse(formData.get("requestId"));
  if (!p.success) return { status: "error", message: p.error.issues[0].message };
  const { state, result } = await adminStep("billing.verify", "admin_billing_activate", { p_id: p.data }, p.data, "Plan activated.");
  if (state.status === "success" && typeof result === "string") {
    const info = await activationEmailInfo(p.data, result);
    if (info) after(() => emailBillingCustomer(info.userId, "activated", info.email));
    revalidatePath("/admin/users");
  }
  return state;
}
