"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* Copies text and says so for two seconds. A blocked clipboard says that too,
   because a button that silently does nothing gets pressed again and again. */
export function CopyButton({
  text,
  label = "Copy",
  variant = "outline",
  className,
}: {
  text: string;
  label?: string;
  variant?: "primary" | "outline";
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <Button type="button" size="sm" variant={variant} onClick={copy} className={cn("shrink-0", className)}>
      {state === "copied" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Select and copy it" : label}
      </span>
    </Button>
  );
}

/* An address a person can read, select and copy. */
export function CopyLink({ url, label, className }: { url: string; label: string; className?: string }) {
  return (
    <div className={cn("flex min-w-0 max-w-[520px] items-center gap-2", className)}>
      <input
        readOnly
        value={url}
        aria-label={label}
        onFocus={(e) => e.currentTarget.select()}
        className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-[14px] text-muted"
      />
      <CopyButton text={url} label="Copy link" />
    </div>
  );
}
