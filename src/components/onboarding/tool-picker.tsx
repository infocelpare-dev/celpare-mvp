"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VerifiedTick } from "@/components/ui/verified-tick";
import { LIMITS } from "@/lib/onboarding/options";
import type { ToolOption } from "@/lib/onboarding/server";
import { cn } from "@/lib/utils";

/* The tools somebody already uses, in Settings under Your interests. */

/* Tools shown before a search or Show all. */
const TOOLS_FIRST = 24;

export function ToolPicker({
  tools,
  categoryIds,
  selected,
  onToggle,
}: {
  tools: ToolOption[];
  categoryIds: string[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);

  /* Tools in the categories picked a step ago come first, then the rest by name. */
  const ordered = useMemo(() => {
    const picked = new Set(categoryIds);
    const match = (t: ToolOption) => t.categoryIds.some((c) => picked.has(c));
    return [...tools].sort((x, y) => Number(match(y)) - Number(match(x)) || x.name.localeCompare(y.name));
  }, [tools, categoryIds]);

  const term = q.trim().toLowerCase();
  const filtered = term ? ordered.filter((t) => t.name.toLowerCase().includes(term)) : ordered;
  const shown = term || all ? filtered : filtered.slice(0, TOOLS_FIRST);
  const full = selected.length >= LIMITS.TOOLS;

  return (
    <div>
      <div className="relative max-w-[400px]">
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <label htmlFor="tool-search" className="sr-only">Search tools</label>
        <input
          id="tool-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tools"
          className="h-11 w-full rounded-full border border-border bg-background pl-10 pr-4 text-[16px] text-foreground placeholder:text-muted sm:text-[15px]"
        />
      </div>
      <p className="mt-3 text-[13px] text-muted" aria-live="polite">
        {selected.length > 0 ? `${selected.length} selected` : "None selected yet"}
      </p>

      <div role="group" aria-label="AI tools" className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {shown.map((t) => {
          const on = selected.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              disabled={full && !on}
              onClick={() => onToggle(t.id)}
              className={cn(
                "flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors duration-200 ease-out disabled:cursor-not-allowed disabled:opacity-40",
                on ? "border-foreground bg-surface" : "border-border bg-elevated hover:bg-surface",
              )}
            >
              <ToolLogo name={t.name} logoUrl={t.logoUrl} />
              <span className="flex min-w-0 items-center gap-1 text-[14px] font-medium">
                <span className="truncate">{t.name}</span>
                {t.verified ? <VerifiedTick className="size-3.5 shrink-0" /> : null}
              </span>
              {on ? <span aria-hidden className="ml-auto size-2.5 shrink-0 rounded-full bg-accent ring-1 ring-foreground/20" /> : null}
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? <p className="mt-4 text-[14px] text-muted">No tool by that name yet.</p> : null}

      {!term && !all && filtered.length > TOOLS_FIRST ? (
        <Button variant="outline" size="sm" className="mt-4" onClick={() => setAll(true)}>
          Show all {filtered.length} tools
        </Button>
      ) : null}
    </div>
  );
}

function ToolLogo({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  if (logoUrl) {
    /* A plain img: third party hosts, the precedent in ask/tool-cards.tsx. */
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img src={logoUrl} alt="" loading="lazy" className="size-8 shrink-0 rounded-lg border border-border bg-background object-contain" />
    );
  }
  return (
    <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface font-display text-[14px] font-semibold text-muted">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
