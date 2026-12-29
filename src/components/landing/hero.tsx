import { Container } from "@/components/ui/container";
import { HeroAsk } from "./hero-ask";

/*
  The hero is the product (founder 2026-12-29): the tagline, one sentence and a
  question box that works. The founder block that sat here moved to its own
  section, Audiences, so one thing is asked of a visitor at a time.
*/
const delay = (ms: number) => ({ "--reveal-delay": `${ms}ms` }) as React.CSSProperties;

export function Hero() {
  return (
    <section className="pb-14 pt-10 text-center sm:pb-20 sm:pt-14">
      <Container>
        <h1 className="reveal-load font-display text-[clamp(3.1rem,8vw,6rem)] font-normal leading-[0.98] tracking-[-0.045em]">
          Right tool.
          <br />
          Right result.
        </h1>
        <p
          style={delay(100)}
          className="reveal-load mx-auto mt-6 max-w-[46ch] text-[18px] leading-[1.55] text-muted sm:text-[20px]"
        >
          Say what you need in plain words. Celpare finds, compares and
          recommends the AI tools and models that fit.
        </p>
        <div style={delay(200)} className="reveal-load mt-8">
          <HeroAsk />
        </div>
        <p style={delay(280)} className="reveal-load mt-7 text-[14px] text-muted">
          Free to start. No card required.
        </p>
      </Container>
    </section>
  );
}
