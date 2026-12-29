import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container, Section } from "@/components/ui/container";
import { providerLogo } from "@/lib/models/provider-logo";
import { LandingHead } from "./section-head";

/*
  New models with their real prices (founder 2026-12-29). Every row is an
  approved public.models row with the price its page shows, from the OpenRouter
  listing read 2026-12-29. Static like the rest of the page: when a row changes
  in the catalogue, change it here. Order is release date, newest first, and
  says nothing about which is better.
*/
const MODELS = [
  { slug: "kimi-k3-2-flash", name: "Kimi K3.2 Flash", maker: "Moonshot AI", input: "$0.30", output: "$1.20", context: "1M" },
  { slug: "claude-opus-5-6", name: "Claude Opus 5.6", maker: "Anthropic", input: "$4", output: "$20", context: "1M" },
  { slug: "claude-sonnet-5-6", name: "Claude Sonnet 5.6", maker: "Anthropic", input: "$2", output: "$10", context: "1M" },
  { slug: "gemini-helium", name: "Gemini Helium", maker: "Google", input: "$1.50", output: "$7.50", context: "1M" },
  { slug: "gpt-6-3-astra", name: "GPT-6.3 Astra", maker: "OpenAI", input: "$8", output: "$40", context: "1.05M" },
  { slug: "gpt-6-2-sol", name: "GPT-6.2 Sol", maker: "OpenAI", input: "$2", output: "$10", context: "1.05M" },
] as const;

const COLS = "sm:grid-cols-[minmax(0,1fr)_110px_110px_110px_24px]";

export function ModelsPreview() {
  return (
    <Section id="models" className="scroll-mt-[76px] sm:py-28">
      <Container>
        <LandingHead
          title="The newest models, with the price on the label"
          body="What each one costs, how much it can read and what it is built for, with the source on every page."
          href="/explore?tab=models"
          action="See all models"
        />
        <div aria-hidden className={`hidden gap-4 border-b border-border px-2 pb-3 text-[13px] text-muted sm:grid ${COLS}`}>
          <span>Model</span>
          <span className="text-right">Input</span>
          <span className="text-right">Output</span>
          <span className="text-right">Context</span>
          <span />
        </div>
        <ul>
          {MODELS.map((m) => {
            const logo = providerLogo(m.maker);
            return (
              <li key={m.slug} className="border-b border-border">
                <Link
                  href={`/models/${m.slug}`}
                  prefetch={false}
                  className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-2 py-5 transition-colors duration-200 ease-out hover:bg-surface ${COLS}`}
                >
                  <span className="flex min-w-0 items-center gap-4">
                    {logo ? (
                      <Image src={logo} alt="" width={40} height={40} unoptimized className="size-10 shrink-0 rounded-xl border border-border bg-background object-cover" />
                    ) : (
                      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface font-display text-[16px] font-medium">
                        {m.maker.charAt(0)}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate font-display text-[18px] font-medium tracking-[-0.015em] sm:text-[21px]">{m.name}</span>
                      <span className="block text-[14px] text-muted">{m.maker}</span>
                    </span>
                  </span>
                  <Price label="Input" value={m.input} />
                  <Price label="Output" value={m.output} />
                  <Price label="Context" value={m.context} />
                  <ArrowUpRight className="col-start-2 row-start-1 size-5 justify-self-end text-muted transition-colors duration-200 group-hover:text-foreground sm:col-start-auto sm:row-start-auto" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-5 px-2 text-[13px] text-muted">
          Newest first. US dollars per 1M tokens, from the OpenRouter listing on 29 Dec 2026.
        </p>
      </Container>
    </Section>
  );
}

/* On a phone each number carries its own label; from sm the header row does. */
function Price({ label, value }: { label: string; value: string }) {
  return (
    <span className="col-span-2 flex justify-between text-[15px] tabular-nums sm:col-span-1 sm:block sm:text-right sm:text-[16px]">
      <span className="text-muted sm:sr-only">{label} </span>
      {value}
    </span>
  );
}
