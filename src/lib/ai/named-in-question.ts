/*
  Tools a question names outright: a pasted Celpare link, or a product name.

  "what about this one https://celpare.com/tools/higgsfield" was answered with
  "Higgsfield is not in the catalogue" while it was (founder, 2026-12-30): the
  keyword search read the link as one unknown word. A name in a long question
  loses the same way, because the search needs half of all the words to match.

  These are guesses at a slug. The database returns only approved tools whose
  slug is exactly one of them, so a wrong guess finds nothing.
*/

/* search_tools_by_slugs reads at most 12. */
const MAX = 12;

/* Tools whose name is also an ordinary word. They count only when written as a
   name, with a capital that does not simply start the sentence. */
const ALSO_WORDS = new Set([
  "captions", "chroma", "consensus", "exa", "flux", "gamma", "make", "neon", "notion", "quark", "replit", "runway",
]);

const COMMON = new Set(
  "a about ai an and any app apps are at be best better between can cheap cheaper compare do does find for free from get give good has have help how i in into is it like me my need of on one or our should some than that the their this to tool tools turn use versus vs want we what when where which who why will with work you your".split(" "),
);

const LINK = /(?:^|[^a-z0-9.-])(?:https?:\/\/)?(?:www\.)?celpare\.com\/tools\/([a-z0-9-]{2,60})/gi;

const slugify = (words: string[]) => words.join("-").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export function slugsInQuestion(question: string): string[] {
  const out = new Set<string>();
  for (const m of question.matchAll(LINK)) out.add(m[1]!.toLowerCase());

  const text = question.replace(/https?:\/\/\S+|\bcelpare\.com\S*/gi, " ");
  const names: { slug: string; score: number }[] = [];
  const hasCapital = (w: string) => /^\p{Lu}/u.test(w);
  for (const sentence of text.split(/[.!?]\s+|[!?\n]/)) {
    /* A comma or "or" separates names, so a pair never crosses one. */
    let opening = true;
    for (const part of sentence.split(/[,;:()/]|\s(?:or|and|vs\.?|versus)\s/i)) {
      const words = part.trim().split(/\s+/).map((w) => w.replace(/['\u2019]s$/u, "").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean);
      words.forEach((word, i) => {
        const low = word.toLowerCase();
        const cap = hasCapital(word) && !(opening && i === 0);
        const next = words[i + 1];
        /* "claude code" is a better reading than "claude", and a word written
           as a name is a better one than a word that is not. */
        if (next && !COMMON.has(low) && !COMMON.has(next.toLowerCase())) {
          names.push({ slug: slugify([word, next]), score: cap ? 3 : 1 });
        }
        if (low.length < 2 || COMMON.has(low) && !(ALSO_WORDS.has(low) && cap)) return;
        if (ALSO_WORDS.has(low) && !cap) return;
        names.push({ slug: slugify([word]), score: cap ? 2 : 0 });
      });
      if (words.length > 0) opening = false;
    }
  }
  names.sort((a, b) => b.score - a.score);
  for (const n of names) if (n.slug.length >= 2 && out.size < MAX) out.add(n.slug);
  return [...out];
}
