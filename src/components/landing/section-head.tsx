import { ButtonLink } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

/* The landing page's section heading: large and left aligned, with the one
   action of the section beside it instead of centred under the content. */
export function LandingHead({ title, body, href, action }: { title: string; body: string; href?: string; action?: string }) {
  return (
    <div className="mb-10 flex flex-col gap-6 sm:mb-14 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-[640px]">
        <h2 className="font-display text-[clamp(2rem,4.4vw,3.25rem)] font-medium leading-[1.06] tracking-[-0.03em] [text-wrap:balance]">
          {title}
        </h2>
        <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-muted">{body}</p>
      </div>
      {href && action ? (
        <ButtonLink href={href} variant="outline" className="h-11 shrink-0 self-start px-6 text-[15px] lg:self-auto">
          {action}
          <ArrowRight className="size-4" aria-hidden />
        </ButtonLink>
      ) : null}
    </div>
  );
}
