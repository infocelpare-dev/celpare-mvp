/*
  First questions to ask Celpare, for the two kinds of people who join
  (founder 2026-12-29). Shown after sign up, on the empty Ask page and on the
  landing page, so all three offer the same ones.

  Each must be answerable from the catalogue, Celpare's docs or a web search,
  and must pass the scope check in lib/ai/classify.ts; the test holds that.
*/

export type Audience = "user" | "developer";

export const QUESTIONS: Record<Audience, readonly string[]> = {
  user: [
    "Which AI can automate my daily tasks?",
    "Which free AI can help me write a better CV?",
    "Which AI can help me study and pass my exams?",
    "Which AI can take notes in my meetings?",
    "Which AI can turn my photos into a video?",
    "Which AI can write and answer my emails?",
  ],
  developer: [
    "How do I submit my tool on Celpare?",
    "Which AI tools can help me start a business?",
    "Which AI coding tool should I use: Cursor, Codex or Claude Code?",
    "What is the cheapest AI model API for my app?",
    "Which AI model is best for building an agent?",
    "Which AI tools can help me get my first customers?",
  ],
};

/*
  Carrying a question to Ask Celpare from another Celpare page.

  In this tab's sessionStorage, never in the address (D282). Only this site can
  write there, so a link on another site cannot make somebody's account ask
  something, and the question stays out of the address bar, history and request
  logs. It also survives log in and sign up in the same tab, so it is asked
  once the person is back. Asked once, and forgotten after a day
  or when the tab closes.
*/
export const PENDING_KEY = "cp_question";
export const PENDING_MAX_AGE = 24 * 60 * 60 * 1000;
export const QUESTION_MAX = 500;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/* Storage can be blocked by the browser, and reading it then throws. */
function tabStore(): Store | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function stashQuestion(question: string, store = tabStore(), now = Date.now()): void {
  const q = question.trim().slice(0, QUESTION_MAX);
  if (!q) return;
  try {
    store?.setItem(PENDING_KEY, JSON.stringify({ q, at: now }));
  } catch {
    /* Full or blocked: Ask opens empty, which is still useful. */
  }
}

/* The waiting question, left in place. Anything malformed or old is dropped. */
export function peekQuestion(store = tabStore(), now = Date.now()): string | null {
  try {
    const raw = store?.getItem(PENDING_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { q?: unknown; at?: unknown };
    if (typeof v.q === "string" && typeof v.at === "number" && now >= v.at && now - v.at <= PENDING_MAX_AGE) {
      return v.q.trim().slice(0, QUESTION_MAX) || null;
    }
    store?.removeItem(PENDING_KEY);
  } catch {
    /* Blocked or not ours. */
  }
  return null;
}

export function takeQuestion(store = tabStore(), now = Date.now()): string | null {
  const q = peekQuestion(store, now);
  try {
    store?.removeItem(PENDING_KEY);
  } catch {
    /* Blocked: nothing was read either. */
  }
  return q;
}
