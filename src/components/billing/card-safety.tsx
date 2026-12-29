import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/*
  Where card details go, next to every Pay button (founder 2026-12-29, from
  SifaloPay's owners). SifaloPay publishes no statement of its own, so the
  sentence says it is what they told us rather than promising it for them.
*/
export function CardSafety({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-left", className)}>
      <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
      <p className="text-[14px] leading-relaxed text-muted">
        <span className="font-medium text-foreground">Celpare never sees or saves your card details.</span> They go to the
        company behind your card, such as Mastercard or Visa. SifaloPay only passes them on, and tells us it does not
        save them either.
      </p>
    </div>
  );
}
