"use client";

import type { Audience } from "@/lib/onboarding/questions";
import { cn } from "@/lib/utils";

/* Which suggested questions to show: for people who use AI, or who build it. */
const TABS: { key: Audience; label: string }[] = [
  { key: "user", label: "I use AI" },
  { key: "developer", label: "I build AI" },
];

export function AudienceToggle({
  value,
  onChange,
  className,
}: {
  value: Audience;
  onChange: (audience: Audience) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <div role="group" aria-label="Show questions for" className="inline-flex rounded-full border border-border p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={value === t.key}
            onClick={() => onChange(t.key)}
            className={cn(
              "min-h-9 cursor-pointer rounded-full px-4 text-[14px] transition-colors duration-200 ease-out",
              value === t.key ? "bg-surface font-medium text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
