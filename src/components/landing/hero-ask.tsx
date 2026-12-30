"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QUESTIONS, stashQuestion, type Audience } from "@/lib/onboarding/questions";
import { AudienceToggle } from "@/components/ask/audience-toggle";

/*
  The hero's real question box: it opens Ask Celpare and sends what was typed.
  The questions under it are the ones offered after sign up, for the same two
  kinds of people (lib/onboarding/questions.ts).
*/
export function HeroAsk() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [audience, setAudience] = useState<Audience>("user");

  function open(question: string) {
    stashQuestion(question);
    router.push("/ask");
  }

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          open(value);
        }}
        className="flex items-center gap-2 rounded-full border border-foreground/15 bg-elevated p-2 pl-5 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.35)] transition-colors duration-200 focus-within:border-foreground/50 sm:pl-7"
      >
        <label htmlFor="hero-ask" className="sr-only">Ask Celpare about AI tools and models</label>
        <input
          id="hero-ask"
          value={value}
          maxLength={500}
          autoComplete="off"
          onChange={(e) => setValue(e.target.value)}
          placeholder="What do you want AI to do?"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] focus-ring-none placeholder:text-muted sm:text-[18px]"
        />
        <Button type="submit" aria-label="Ask Celpare" className="size-12 shrink-0 px-0">
          <ArrowUp className="size-5" aria-hidden />
        </Button>
      </form>

      <AudienceToggle value={audience} onChange={setAudience} className="mt-6 flex justify-center" />

      <ul className="mt-4 flex flex-wrap justify-center gap-2">
        {QUESTIONS[audience].slice(0, 3).map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => open(q)}
              className="min-h-11 cursor-pointer rounded-full border border-border bg-elevated px-4 py-2 text-[14px] text-foreground/80 transition-colors duration-200 ease-out hover:border-foreground/40 hover:text-foreground"
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
