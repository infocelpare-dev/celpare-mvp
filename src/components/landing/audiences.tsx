import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Container, Section } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { AskLink } from "@/components/ask/ask-link";
import { QUESTIONS, type Audience } from "@/lib/onboarding/questions";

/*
  The two kinds of people Celpare is for, each with questions that open a real
  answer. Carries the "grow your startup" path that used to be in the hero.
*/
const PANELS: { key: Audience; title: string; body: string; href: string; action: string }[] = [
  { key: "user", title: "For people who use AI", body: "Know what to use, what it costs and what to skip.", href: "/get-started", action: "Get started" },
  { key: "developer", title: "For people who build it", body: "List your tool, choose your stack and reach people looking for it.", href: "/startups", action: "Grow your startup" },
];

export function Audiences() {
  return (
    <Section className="sm:py-28">
      <Container>
        <div className="grid gap-4 lg:grid-cols-2">
          {PANELS.map((p) => (
            <div key={p.key} className="flex flex-col rounded-[32px] border border-border bg-surface p-6 sm:p-10">
              <h2 className="font-display text-[clamp(1.75rem,3vw,2.4rem)] font-medium leading-[1.1] tracking-[-0.028em]">{p.title}</h2>
              <p className="mt-3 max-w-[40ch] text-[17px] leading-relaxed text-muted">{p.body}</p>
              <ul className="mb-9 mt-8 divide-y divide-border border-y border-border">
                {QUESTIONS[p.key].slice(0, 4).map((q) => (
                  <li key={q}>
                    <AskLink
                      question={q}
                      className="group flex min-h-14 items-center justify-between gap-4 py-3.5 text-[16px] text-foreground/85 transition-colors duration-200 ease-out hover:text-foreground"
                    >
                      {q}
                      <ArrowUpRight className="size-4 shrink-0 text-muted transition-colors duration-200 group-hover:text-foreground" aria-hidden />
                    </AskLink>
                  </li>
                ))}
              </ul>
              <ButtonLink href={p.href} variant={p.key === "user" ? "primary" : "outline"} className="mt-auto h-12 self-start px-7 text-[16px]">
                {p.action}
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
}
