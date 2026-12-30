import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { slugsInQuestion } from "../named-in-question";

const has = (q: string, ...slugs: string[]) => {
  const got = slugsInQuestion(q);
  for (const s of slugs) assert.ok(got.includes(s), `${s} not in ${got.join(", ")}`);
};
const lacks = (q: string, ...slugs: string[]) => {
  const got = slugsInQuestion(q);
  for (const s of slugs) assert.ok(!got.includes(s), `${s} in ${got.join(", ")}`);
};

describe("tools a question names", () => {
  it("reads a pasted Celpare link, first", () => {
    assert.equal(slugsInQuestion("what about this one https://celpare.com/tools/higgsfield")[0], "higgsfield");
    assert.equal(slugsInQuestion("celpare.com/tools/claude-code?ref=x is it good")[0], "claude-code");
  });

  it("does not read a lookalike site as Celpare", () => {
    lacks("see https://notcelpare.com/tools/higgsfield", "higgsfield");
    lacks("see https://celpare.com.evil.io/tools/higgsfield", "higgsfield");
  });

  it("finds every tool in a comparison, with any capitals", () => {
    has("Which AI coding tool should I use: Cursor, Codex or Claude Code?", "cursor", "codex", "claude-code");
    has("cursor vs codex", "cursor", "codex");
    has("Is higgsfield's free plan any good?", "higgsfield");
  });

  it("does not take an ordinary word for a product", () => {
    lacks("Make me a video with captions", "make", "captions");
    has("Is Zapier or Make better?", "zapier", "make");
  });

  it("asks the database for at most 12", () => {
    assert.ok(slugsInQuestion("alpha beta ".repeat(3) + Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ")).length <= 12);
    assert.deepEqual(slugsInQuestion(""), []);
  });
});
