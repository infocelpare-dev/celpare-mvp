import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FREE_BACKUPS, isFreeModel, paidModelRefusal } from "../providers/free-only";
import { createOpenAiCompatibleProvider } from "../providers/openai-compatible";

const FREE = "nvidia/nemotron-3-ultra-550b-a55b:free";
const PAID = "nvidia/nemotron-3-ultra-550b-a55b";

describe("free only lock (D229)", () => {
  it("allows the free Nemotron 3 Ultra slug", () => {
    assert.equal(isFreeModel(FREE), true);
    assert.equal(paidModelRefusal(FREE, {}), null);
  });

  it("allows the OpenRouter free router", () => {
    assert.equal(paidModelRefusal("openrouter/free", {}), null);
  });

  it("refuses the paid slug of the same model", () => {
    const why = paidModelRefusal(PAID, {});
    assert.ok(why);
    assert.match(why, /nemotron-3-ultra-550b-a55b"/);
  });

  it("allows a paid slug only with OPENROUTER_ALLOW_PAID=on", () => {
    assert.equal(paidModelRefusal(PAID, { OPENROUTER_ALLOW_PAID: "on" }), null);
    assert.ok(paidModelRefusal(PAID, { OPENROUTER_ALLOW_PAID: "yes" }));
    assert.ok(paidModelRefusal(PAID, { OPENROUTER_ALLOW_PAID: "" }));
  });

  it("refuses an empty or missing slug", () => {
    assert.ok(paidModelRefusal("", {}));
    assert.ok(paidModelRefusal(undefined, {}));
  });

  it("is not mistaken for a retryable upstream error", () => {
    const why = paidModelRefusal(PAID, {}) ?? "";
    assert.doesNotMatch(why, /overload|temporarily|rate.?limit|timeout|unavailable|capacity|try again/i);
    assert.doesNotMatch(why, /\b(408|409|429|500|502|503|504|529)\b/);
  });
});

describe("backup models", () => {
  const sent = async (model: string, backups: string[]) => {
    const real = globalThis.fetch;
    let body: { model: string; models?: string[] } | null = null;
    globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }));
    }) as typeof fetch;
    try {
      const p = createOpenAiCompatibleProvider({
        name: "openrouter", baseUrl: "http://x", apiKey: () => "k",
        checkModel: (m) => paidModelRefusal(m, {}), backupModels: () => backups,
      });
      await p.generate({ feature: "ask", system: "s", messages: [], model, maxOutputTokens: 1 });
    } finally {
      globalThis.fetch = real;
    }
    return body!;
  };

  it("are all free (D229)", () => {
    for (const m of FREE_BACKUPS) assert.equal(isFreeModel(m), true, m);
  });

  it("follow the configured model, so a switched off one still gets an answer", async () => {
    assert.deepEqual((await sent(FREE, [...FREE_BACKUPS])).models, [FREE, ...FREE_BACKUPS]);
  });

  it("never repeat the main model and never let a paid one through", async () => {
    assert.deepEqual((await sent(FREE_BACKUPS[0], [...FREE_BACKUPS])).models, [...FREE_BACKUPS]);
    assert.equal((await sent(FREE, [PAID])).models, undefined);
  });
});
