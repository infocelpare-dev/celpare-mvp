"use client";

import { useId, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-link";
import { BADGE, badgeHtml, badgePath, type Announcement, type BadgeTheme, type ShareTool } from "@/content/share-kit";
import { cn } from "@/lib/utils";

/*
  The announcement and the badge, on /developer/tools/[id]/share. The text is
  the founder's to change: Copy and the share links use what is in the box.
*/

const LINK =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-elevated px-4 text-sm font-medium transition-colors duration-200 ease-out hover:bg-surface";

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={legend} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-9 cursor-pointer rounded-full border px-4 text-sm transition-colors duration-200 ease-out",
            o.value === value
              ? "border-transparent bg-primary text-on-primary"
              : "border-border text-muted hover:bg-surface hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AnnouncementCard({ items, url }: { items: Announcement[]; url: string }) {
  const [id, setId] = useState(items[0]!.id);
  const [texts, setTexts] = useState(() => Object.fromEntries(items.map((i) => [i.id, i.text])) as Record<Announcement["id"], string>);
  const field = useId();
  const current = items.find((i) => i.id === id)!;
  const text = texts[id];
  const q = encodeURIComponent(text);

  return (
    <Card>
      <h2 className="font-display text-[18px] font-semibold">Tell your users</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">
        The people who already use your tool are the best ones to share it with. Pick one, change anything you like and post it.
      </p>
      <div className="mt-4">
        <Choice legend="Announcement" value={id} onChange={setId} options={items.map((i) => ({ value: i.id, label: i.label }))} />
      </div>
      <label htmlFor={field} className="mt-4 block text-[13px] text-muted">
        {current.hint}
      </label>
      <textarea
        id={field}
        value={text}
        onChange={(e) => setTexts((t) => ({ ...t, [id]: e.target.value }))}
        rows={id === "short" ? 6 : 10}
        className="mt-1.5 w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] leading-relaxed"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={text} label="Copy text" variant="primary" />
        {id === "short" ? (
          <a className={LINK} href={`https://x.com/intent/post?text=${q}`} target="_blank" rel="noopener noreferrer">
            Post on X <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
        {id === "post" ? (
          <a
            className={LINK}
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open LinkedIn <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
        {id !== "post" ? (
          <a className={LINK} href={`https://wa.me/?text=${q}`} target="_blank" rel="noopener noreferrer">
            WhatsApp <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </div>
      {id === "post" ? (
        <p className="mt-2 text-[13px] text-muted">LinkedIn only takes the link, so copy the text first and paste it there.</p>
      ) : null}
    </Card>
  );
}

export function BadgeCard({ tool, origin }: { tool: ShareTool; origin: string }) {
  const [theme, setTheme] = useState<BadgeTheme>("light");
  const code = badgeHtml(tool, origin, theme);

  return (
    <Card>
      <h2 className="font-display text-[18px] font-semibold">Add the badge to your website</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">It links to your Celpare page. Paste the code where you want it, such as your footer.</p>
      <div className="mt-4">
        <Choice
          legend="Badge colour"
          value={theme}
          onChange={setTheme}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </div>
      <div className="mt-4 flex justify-center rounded-xl border border-border bg-surface px-4 py-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={badgePath(theme)} alt="Listed on Celpare badge" width={BADGE.width} height={BADGE.height} />
      </div>
      <pre tabIndex={0} aria-label="Badge code" className="mt-3 whitespace-pre-wrap break-all rounded-xl border border-border bg-background p-3 font-mono text-[12px] leading-relaxed">
        {code}
      </pre>
      <CopyButton text={code} label="Copy code" className="mt-3" />
    </Card>
  );
}
