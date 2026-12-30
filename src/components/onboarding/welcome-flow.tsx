"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Code2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { finishOnboarding, saveOnboarding } from "@/app/actions/onboarding";
import { AUDIENCE_ROLE } from "@/lib/onboarding/options";
import { peekQuestion, QUESTIONS, stashQuestion, type Audience } from "@/lib/onboarding/questions";

/*
  After sign up (D279, founder 2026-12-29): one choice, then something to ask.
  The seven questions before it asked for a lot and gave nothing back; this
  ends on a real answer from Ask Celpare instead.
*/

const CHOICES: { key: Audience; title: string; body: string; icon: typeof Code2 }[] = [
  { key: "user", title: "I use AI", body: "Find the right AI for work, study and everyday tasks.", icon: Sparkles },
  { key: "developer", title: "I build AI", body: "Developers and startups: pick a stack, list a tool, reach users.", icon: Code2 },
];

export function WelcomeFlow({ finishTo }: { finishTo: string }) {
  const router = useRouter();
  const [audience, setAudience] = useState<Audience | null>(null);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  /* Keyboard and screen reader users start each step at its heading. */
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [audience]);

  function choose(key: Audience) {
    moved.current = true;
    setError("");
    start(async () => {
      const r = await saveOnboarding({ role: AUDIENCE_ROLE[key] });
      if (!r.ok) return setError(r.message);
      /* They asked something before signing up: that is their first question. */
      if (peekQuestion()) return leave("/ask");
      setAudience(key);
    });
  }

  function ask(q: string) {
    stashQuestion(q);
    leave("/ask");
  }

  function leave(to: string, skipped = false) {
    setError("");
    start(async () => {
      if (skipped) await saveOnboarding({ skipped: "role" });
      const r = await finishOnboarding();
      if (!r.ok) return setError(r.message);
      router.replace(to);
    });
  }

  return (
    <div>
      <p className="text-[14px] text-muted" aria-live="polite">Step {audience ? 2 : 1} of 2</p>

      <h1
        ref={headingRef}
        tabIndex={-1}
        className="focus-ring-none mt-4 font-display text-[30px] font-medium leading-tight tracking-[-0.025em] [text-wrap:balance] sm:text-[38px]"
      >
        {audience ? "What do you want to know first?" : "Welcome to Celpare. How do you work with AI?"}
      </h1>
      <p className="mt-3 text-[16px] text-muted">
        {audience ? "Tap a question and Ask Celpare answers it, or write your own." : "Tap one. You can do both later."}
      </p>

      {audience === null ? (
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {CHOICES.map(({ key, title, body, icon: Icon }) => (
            <button
              key={key}
              type="button"
              disabled={pending}
              onClick={() => choose(key)}
              className="group flex min-h-[190px] cursor-pointer flex-col rounded-3xl border border-border bg-elevated p-6 text-left transition-colors duration-200 ease-out hover:border-foreground/40 disabled:cursor-wait disabled:opacity-60"
            >
              <span className="flex size-11 items-center justify-center rounded-2xl bg-accent text-on-accent">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="mt-auto flex items-center justify-between gap-3 pt-6 font-display text-[21px] font-medium tracking-[-0.02em]">
                {title}
                <ArrowRight className="size-5 text-muted transition-colors duration-200 group-hover:text-foreground" aria-hidden />
              </span>
              <span className="mt-1.5 text-[14px] leading-relaxed text-muted">{body}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = question.trim();
              if (q) ask(q);
            }}
            className="flex items-center gap-2 rounded-full border border-border bg-elevated p-1.5 pl-5 focus-within:border-foreground"
          >
            <label htmlFor="first-question" className="sr-only">Your own question</label>
            <input
              id="first-question"
              value={question}
              maxLength={500}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Write your own question"
              className="min-w-0 flex-1 bg-transparent py-2 text-[16px] focus-ring-none placeholder:text-muted"
            />
            <Button type="submit" disabled={pending || !question.trim()} aria-label="Ask Celpare" className="size-10 shrink-0 px-0">
              <ArrowUp className="size-4" aria-hidden />
            </Button>
          </form>

          <ul className="mt-4 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-elevated">
            {QUESTIONS[audience].map((q) => (
              <li key={q}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => ask(q)}
                  className="group flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 px-5 py-3.5 text-left text-[15px] transition-colors duration-200 ease-out hover:bg-surface disabled:cursor-wait disabled:opacity-60"
                >
                  {q}
                  <ArrowUpRight className="size-4 shrink-0 text-muted transition-colors duration-200 group-hover:text-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error ? <p role="alert" className="mt-6 text-[14px] text-danger-text">{error}</p> : null}

      <div className="mt-8 flex items-center justify-between gap-3">
        {audience ? (
          <Button variant="ghost" disabled={pending} onClick={() => setAudience(null)}>
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Button>
        ) : <span />}
        <Button variant="ghost" disabled={pending} onClick={() => leave(finishTo, audience === null)}>
          Skip for now
        </Button>
      </div>
    </div>
  );
}
