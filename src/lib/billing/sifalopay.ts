import { createHmac, timingSafeEqual } from "node:crypto";

/*
  SifaloPay, the card checkout (phase CARD, D277). Server only: the keys are
  read from the environment on each call and never logged.

    SIFALO_API_USER        username of the API key (Merchant, API)
    SIFALO_API_KEY         the API key; the pair is HTTP Basic auth
    SIFALO_WEBHOOK_SECRET  signing secret from Business, Webhooks
                           (WEBHOOK_SECRET is read too, the name first used)

  The same three with SIFALO_TEST_ in front are for test payments (D278): a
  separate account on SifaloPay's staging system, pay.sifalo.net, where only
  test cards work. Live keys work only on the live hosts and staging keys only
  on staging, and the database settles a test request only from a test answer.

  Source: developer.sifalopay.com, read 2026-12-29. POST /gateway/ with
  gateway "checkout" returns a key and token for the hosted page; the customer
  comes back to return_url with a sid; POST /gateway/v2/verify.php with our
  login says what really happened. Paid means status "success" AND code 601.
*/

export type PayMode = "live" | "test";

const HOSTS = {
  live: { api: "https://api.sifalopay.com/gateway/", checkout: "https://pay.sifalo.com/checkout/" },
  test: { api: "https://spay-api.sifalo.net/gateway/", checkout: "https://pay.sifalo.net/checkout/" },
} as const;

function keys(mode: PayMode): { user?: string; key?: string } {
  return mode === "test"
    ? { user: process.env.SIFALO_TEST_API_USER?.trim(), key: process.env.SIFALO_TEST_API_KEY?.trim() }
    : { user: process.env.SIFALO_API_USER?.trim(), key: process.env.SIFALO_API_KEY?.trim() };
}

export function sifaloConfigured(mode: PayMode = "live"): boolean {
  const k = keys(mode);
  return Boolean(k.user && k.key);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SID = /^[A-Za-z0-9_-]{1,120}$/;
export const isRequestId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
export const isSid = (v: unknown): v is string => typeof v === "string" && SID.test(v);

/* ------------------------------------------------------------------ webhook */

const MAX_AGE_SECONDS = 300;

/* HMAC-SHA256 of "<timestamp>.<raw body>", sent as "v1=<hex>". Constant time;
   a missing secret, header or an old timestamp is a refusal, never a pass. */
export function verifyWebhook(input: {
  raw: string;
  timestamp: string | null;
  signature: string | null;
  secret: string | undefined;
  now?: number;
}): boolean {
  const { raw, timestamp, signature, secret } = input;
  if (!secret || !timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return false;
  const now = input.now ?? Date.now() / 1000;
  if (Math.abs(now - Number(timestamp)) > MAX_AGE_SECONDS) return false;
  const given = /^v1=([0-9a-f]{64})$/i.exec(signature.trim());
  if (!given) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`, "utf8").digest();
  return timingSafeEqual(expected, Buffer.from(given[1]!, "hex"));
}

/* Which system signed a webhook, or null when neither did. Both portals can
   save the same address, because each signs with its own secret. */
export function webhookMode(input: Omit<Parameters<typeof verifyWebhook>[0], "secret">): PayMode | null {
  if (verifyWebhook({ ...input, secret: process.env.SIFALO_WEBHOOK_SECRET || process.env.WEBHOOK_SECRET })) return "live";
  if (verifyWebhook({ ...input, secret: process.env.SIFALO_TEST_WEBHOOK_SECRET })) return "test";
  return null;
}

/* ------------------------------------------------------------------ API */

/* The part of a verify answer we use. The payer's account number is dropped
   here, so it can be neither stored nor logged further on. */
export type SifaloPayment = {
  sid: string;
  order_id: string | null;
  txn_type: string | null;
  ref_txn_sid: string | null;
  payment_type: string | null;
  amount: string | null;
  currency: string | null;
  status: string;
  code: number;
};

async function call(mode: PayMode, path: string, body: Record<string, string>): Promise<Record<string, unknown>> {
  const { user, key } = keys(mode);
  if (!user || !key) throw new Error("SifaloPay keys are not set");
  const res = await fetch(`${HOSTS[mode].api}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${user}:${key}`, "utf8").toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`SifaloPay ${path || "checkout"} answered ${res.status} without JSON`);
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("SifaloPay answered with no object");
  const out = json as Record<string, unknown>;
  /* Code 0 is a wrong username or key: our mistake, never "not paid". */
  if (!res.ok || String(out.code) === "0") {
    throw new Error(`SifaloPay ${path || "checkout"} ${res.status}: ${String(out.response ?? "refused").slice(0, 160)}`);
  }
  return out;
}

/* Cents to "7.99" with integers only. */
export function amountString(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error("bad amount");
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

/* Pure, so a test pins it. The order id goes in the return address, as the
   docs ask, and in the body, where every other SifaloPay call takes it. */
export function checkoutBody(input: { requestId: string; amountCents: number; origin: string }) {
  if (!isRequestId(input.requestId)) throw new Error("bad request id");
  return {
    amount: amountString(input.amountCents),
    gateway: "checkout",
    currency: "USD",
    order_id: input.requestId,
    return_url: `${input.origin.replace(/\/+$/, "")}/api/billing/sifalopay/return?order_id=${input.requestId}`,
  };
}

/* Opens a hosted checkout and returns its address. The address expires, so it
   is never stored: Continue to payment opens a fresh one. */
export async function createCheckout(input: Parameters<typeof checkoutBody>[0], mode: PayMode): Promise<string> {
  const r = await call(mode, "", checkoutBody(input));
  if (typeof r.key !== "string" || typeof r.token !== "string" || !r.key || !r.token) {
    throw new Error(`SifaloPay opened no checkout: ${String(r.response ?? r.code ?? "no key").slice(0, 160)}`);
  }
  const url = new URL(HOSTS[mode].checkout);
  url.searchParams.set("key", r.key);
  url.searchParams.set("token", r.token);
  return url.toString();
}

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);

export function parsePayment(r: Record<string, unknown>): SifaloPayment | null {
  const sid = text(r.sid);
  const code = Number(r.code);
  if (!sid || !Number.isInteger(code)) return null;
  return {
    sid,
    order_id: text(r.order_id),
    txn_type: text(r.txn_type),
    ref_txn_sid: text(r.ref_txn_sid),
    payment_type: text(r.payment_type),
    amount: text(r.amount),
    currency: text(r.currency),
    status: (text(r.status) ?? "").toLowerCase(),
    code,
  };
}

/* What SifaloPay says about a payment. Null when it knows of none, which is
   the answer for a checkout nobody has paid. Throws when it cannot say. */
export async function verifyPayment(by: { sid: string } | { orderId: string }, mode: PayMode): Promise<SifaloPayment | null> {
  if ("sid" in by) {
    if (!isSid(by.sid)) throw new Error("bad sid");
    return parsePayment(await call(mode, "v2/verify.php", { sid: by.sid }));
  }
  if (!isRequestId(by.orderId)) throw new Error("bad order id");
  return parsePayment(await call(mode, "v2/verify.php", { order_id: by.orderId }));
}

/* We only ever send people to a SifaloPay page. */
export function isSifaloCheckoutUrl(url: unknown): url is string {
  if (typeof url !== "string" || url.length > 1000) return false;
  return url.startsWith(`${HOSTS.live.checkout}?`) || url.startsWith(`${HOSTS.test.checkout}?`);
}

/* "Card", "eDahab": the method as people know it. */
export function methodLabel(method: string | null | undefined): string {
  const m = (method ?? "").trim().toUpperCase();
  if (!m) return "Not known";
  return { CARD: "Card", EDAHAB: "eDahab", WAAFI: "Waafi", "PREMIER WALLET": "Premier Wallet" }[m] ?? method!.trim();
}
