import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { announcements, badgeHtml, profileItems, toolUrl, X_LIMIT } from "../share-kit";

const O = "https://celpare.com/";
const url = toolUrl(O, "acme-ai");
const xLength = (t: string) => t.replace(/https:\/\/\S+/g, "x".repeat(23)).length;

describe("share kit", () => {
  it("builds the public link", () => assert.equal(url, "https://celpare.com/tools/acme-ai"));

  it("keeps the short post inside X's limit, even with the longest name and tagline", () => {
    for (const [n, t] of [[4, 20], [60, 200], [120, 200]] as const) {
      const text = announcements({ name: "N".repeat(n), slug: "a", tagline: "word ".repeat(40).slice(0, t) }, url)[0]!.text;
      assert.ok(xLength(text) <= X_LIMIT, `${n}/${t}: ${xLength(text)}`);
      assert.ok(text.endsWith(url));
    }
  });

  it("works without a tagline, links once, and claims nothing Celpare did not do", () => {
    for (const tagline of [null, "Turns notes into slides"]) {
      for (const a of announcements({ name: "Acme", slug: "acme-ai", tagline }, url)) {
        assert.equal(a.text.split(url).length, 2, a.id);
        assert.doesNotMatch(a.text, /\n{3}|null|best|recommended|chosen|award|\u2014/i);
      }
    }
  });

  it("escapes the name in the badge code", () => {
    const html = badgeHtml({ name: `"><script>x</script>`, slug: "acme-ai", tagline: null }, O, "dark");
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes('src="https://celpare.com/brand/listed-on-celpare-dark.svg"'));
  });

  it("reports what a profile is missing", () => {
    const empty = { tagline: "", description: "Short", logoUrl: "", screenshots: 1, videos: 0, pricing: "", pricingModel: "free", tags: " ", helpLinks: 0 };
    assert.equal(profileItems(empty).filter((i) => i.done).length, 0);
    const full = { tagline: "a", description: "d".repeat(200), logoUrl: "u", screenshots: 2, videos: 1, pricing: "Free", pricingModel: "free", tags: "x", helpLinks: 1 };
    assert.ok(profileItems(full).every((i) => i.done));
  });
});
