import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  amountString,
  checkoutBody,
  createCheckout,
  isSifaloCheckoutUrl,
  methodLabel,
  parsePayment,
  verifyPayment,
  verifyWebhook,
  webhookMode,
} from "../sifalopay";

const ID = "19a8aa5c-3ad4-47dc-bf1e-56d603237f87";
const NOW = 1_795_857_649;
const SECRET = "test-secret";
const sign = (raw: string, ts = String(NOW), secret = SECRET) =>
  `v1=${createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex")}`;

describe("verifyWebhook", () => {
  const raw = '{"sid":"ABCDEF","status":"success","code":601}';
  const ok = { raw, timestamp: String(NOW), signature: sign(raw), secret: SECRET, now: NOW };

  it("accepts the documented signature", () => assert.equal(verifyWebhook(ok), true));

  it("refuses a changed body, a wrong secret, a bare digest and missing parts", () => {
    assert.equal(verifyWebhook({ ...ok, raw: raw.replace("601", "600") }), false);
    assert.equal(verifyWebhook({ ...ok, signature: sign(raw, String(NOW), "other") }), false);
    assert.equal(verifyWebhook({ ...ok, signature: ok.signature.slice(3) }), false);
    assert.equal(verifyWebhook({ ...ok, signature: null }), false);
    assert.equal(verifyWebhook({ ...ok, timestamp: null }), false);
    assert.equal(verifyWebhook({ ...ok, secret: undefined }), false);
    assert.equal(verifyWebhook({ ...ok, secret: "" }), false);
  });

  it("refuses a replay older than five minutes, or a new timestamp on an old signature", () => {
    assert.equal(verifyWebhook({ ...ok, now: NOW + 301 }), false);
    assert.equal(verifyWebhook({ ...ok, timestamp: String(NOW + 400), now: NOW + 400 }), false);
  });
});

describe("webhookMode", () => {
  it("says which system signed, and never takes a missing secret for a match", () => {
    const before = { ...process.env };
    const signers = { live: "aaa", test: "bbb" };
    try {
      delete process.env.SIFALO_WEBHOOK_SECRET;
      process.env.WEBHOOK_SECRET = signers.live;
      process.env.SIFALO_TEST_WEBHOOK_SECRET = signers.test;
      const raw = '{"sid":"A"}';
      const from = (secret: string) => webhookMode({ raw, timestamp: String(NOW), signature: sign(raw, String(NOW), secret), now: NOW });
      assert.equal(from(signers.live), "live");
      assert.equal(from(signers.test), "test");
      assert.equal(from("other"), null);
      delete process.env.SIFALO_TEST_WEBHOOK_SECRET;
      assert.equal(from(signers.test), null);
      assert.equal(from(""), null);
    } finally {
      process.env = before;
    }
  });
});

describe("the checkout request", () => {
  it("sends the exact price in dollars and the order in the return address", () => {
    assert.deepEqual(checkoutBody({ requestId: ID, amountCents: 799, origin: "https://celpare.com/" }), {
      amount: "7.99",
      gateway: "checkout",
      currency: "USD",
      order_id: ID,
      return_url: `https://celpare.com/api/billing/sifalopay/return?order_id=${ID}`,
    });
    assert.throws(() => checkoutBody({ requestId: "x&sid=1", amountCents: 799, origin: "https://celpare.com" }));
  });

  it("writes cents without float arithmetic, and refuses nonsense", () => {
    assert.equal(amountString(14999), "149.99");
    assert.equal(amountString(60000), "600.00");
    assert.equal(amountString(5), "0.05");
    for (const bad of [0, -1, 7.5, NaN]) assert.throws(() => amountString(bad));
  });

  it("sends people only to a SifaloPay page", () => {
    assert.equal(isSifaloCheckoutUrl("https://pay.sifalo.com/checkout/?key=a&token=b"), true);
    assert.equal(isSifaloCheckoutUrl("https://pay.sifalo.com.evil.example/checkout/?key=a"), false);
    assert.equal(isSifaloCheckoutUrl("http://pay.sifalo.com/checkout/?key=a"), false);
  });
});

describe("answers from SifaloPay", () => {
  const paid = { sid: "ABC", txn_type: "DEBIT", order_id: ID, account: "252620000000", payment_type: "CARD", amount: 7.99, currency: "USD", status: "success", code: "601" };

  it("keeps what we use and drops the payer's account number", () => {
    const p = parsePayment(paid)!;
    assert.equal(p.code, 601);
    assert.equal(p.amount, "7.99");
    assert.equal(p.order_id, ID);
    assert.ok(!JSON.stringify(p).includes("252620000000"));
  });

  it("reads an unpaid order as no payment", () => {
    assert.equal(parsePayment({ sid: null, order_id: ID, response: "order_id not found", status: "failed", code: 600 }), null);
  });

  it("names methods for people", () => {
    assert.equal(methodLabel("CARD"), "Card");
    assert.equal(methodLabel("EDAHAB"), "eDahab");
    assert.equal(methodLabel(null), "Not known");
  });
});

describe("calls", () => {
  const env = { ...process.env };
  let sent: { url: string; init: RequestInit }[] = [];
  const reply = (body: unknown, status = 200) =>
    mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
      sent.push({ url, init });
      return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
    });
  beforeEach(() => {
    sent = [];
    process.env.SIFALO_API_USER = "u";
    process.env.SIFALO_API_KEY = "k";
    process.env.SIFALO_TEST_API_USER = "tu";
    process.env.SIFALO_TEST_API_KEY = "tk";
  });
  afterEach(() => {
    mock.restoreAll();
    process.env = { ...env };
  });

  it("keeps live and test apart: hosts and keys never mix", async () => {
    reply({ key: "a+b=", token: "t" });
    const input = { requestId: ID, amountCents: 799, origin: "https://celpare.com" };
    assert.equal(await createCheckout(input, "live"), "https://pay.sifalo.com/checkout/?key=a%2Bb%3D&token=t");
    assert.equal(sent[0]!.url, "https://api.sifalopay.com/gateway/");
    assert.equal((sent[0]!.init.headers as Record<string, string>).Authorization, `Basic ${btoa("u:k")}`);
    assert.match(await createCheckout(input, "test"), /^https:\/\/pay\.sifalo\.net\//);
    assert.equal(sent[1]!.url, "https://spay-api.sifalo.net/gateway/");
    assert.equal((sent[1]!.init.headers as Record<string, string>).Authorization, `Basic ${btoa("tu:tk")}`);
    delete process.env.SIFALO_TEST_API_KEY;
    await assert.rejects(createCheckout(input, "test"), /not set/);
  });

  it("throws on a wrong key, an error page or no session, never reading them as unpaid", async () => {
    reply({ response: "invalid api key", status: "failed", code: 0 }, 401);
    await assert.rejects(verifyPayment({ orderId: ID }, "live"), /invalid api key/);
    mock.restoreAll();
    reply("<html>down</html>", 502);
    await assert.rejects(verifyPayment({ sid: "ABC" }, "live"));
    mock.restoreAll();
    reply({ code: "404", response: "missing" });
    await assert.rejects(createCheckout({ requestId: ID, amountCents: 799, origin: "https://celpare.com" }, "live"));
  });
});
