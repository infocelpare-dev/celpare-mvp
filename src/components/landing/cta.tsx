import { ArrowRight } from "lucide-react";
import { Container, Section } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";

/*
  The closing call to action, on the page canvas like every other section.
  It sat in an ink panel until 2026-10-01, when the founder asked for the black
  block to go; the buttons are the same pills as the hero, so the page ends the
  way it starts.
*/
export function CTA() {
  return (
    <Section className="sm:py-32">
      <Container>
        <div className="px-6 py-6 text-center sm:px-10">
          <h2 className="mx-auto max-w-[16ch] font-display text-[clamp(2.5rem,6.5vw,4.75rem)] font-normal leading-[1.02] tracking-[-0.04em] text-foreground">
            Ready to stop guessing?
          </h2>
          <p className="mx-auto mt-6 max-w-[48ch] text-[18px] leading-relaxed text-muted">
            Find the right AI tool in minutes instead of an afternoon of tabs.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <ButtonLink href="/get-started" className="h-12 px-7 text-[16px]">
              Try Celpare
              <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/demo" variant="outline" className="h-12 px-7 text-[16px]">
              Request a demo
            </ButtonLink>
          </div>
          {/* The pre launch waitlist (D198) was removed 2026-11-09 by the founder:
              Celpare is live, so there is nothing to wait for. */}
        </div>
      </Container>
    </Section>
  );
}
