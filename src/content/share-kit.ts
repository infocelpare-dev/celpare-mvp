/*
  What a founder is given to share their tool: the announcements, the badge
  code and the list of what their profile still needs. Pure, so tests pin it.

  Every sentence states only what is true of any approved tool: it is listed on
  Celpare, and people can compare and review it there. Nothing here says
  "chosen", "best" or "recommended", because approval means none of those.
*/

export type ShareTool = { name: string; slug: string; tagline: string | null };

export const X_LIMIT = 280;
/* X counts any link as 23 characters, whatever its length. */
const X_LINK = 23;

export function toolUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, "")}/tools/${encodeURIComponent(slug)}`;
}

function sentence(text: string | null): string {
  const t = (text ?? "").trim().replace(/\s+/g, " ");
  if (!t) return "";
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max < 12) return "";
  return `${text.slice(0, max - 3).replace(/\s+\S*$/, "").replace(/[\s.,;:]+$/, "")}...`;
}

export type Announcement = { id: "short" | "post" | "users"; label: string; hint: string; text: string };

export function announcements(tool: ShareTool, url: string): Announcement[] {
  const line = sentence(tool.tagline);
  const open = `${tool.name} is now listed on Celpare.`;
  const ask = "Take a look and leave a review:";
  const room = X_LIMIT - open.length - ask.length - X_LINK - 5;
  const short = [open, clip(line, room), `${ask} ${url}`].filter(Boolean).join("\n\n");

  return [
    { id: "short", label: "Short post", hint: "Fits on X.", text: short },
    {
      id: "post",
      label: "Longer post",
      hint: "For LinkedIn, Facebook or a community.",
      text: [
        `${tool.name} is now listed on Celpare, where people find and compare AI tools.`,
        line,
        "Our page shows what it does and how it compares. If you use it, an honest review helps other people decide.",
        url,
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
    {
      id: "users",
      label: "Message to users",
      hint: "For your newsletter, Discord or WhatsApp group.",
      text: [
        "Hi,",
        `${tool.name} now has a page on Celpare, a site where people find and compare AI tools.`,
        "You already know how it works, so your view is worth more than ours. Could you take a minute to leave an honest review, or share the page with someone who needs it?",
        url,
        "Thank you for using it.",
      ].join("\n\n"),
    },
  ];
}

/* ------------------------------------------------------------------ badge */

export type BadgeTheme = "light" | "dark";
export const BADGE = { width: 140, height: 48 } as const;

export function badgePath(theme: BadgeTheme): string {
  return `/brand/listed-on-celpare-${theme}.svg`;
}

export function escapeAttr(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* Pasted into somebody else's site, so the tool's name is escaped. */
export function badgeHtml(tool: ShareTool, origin: string, theme: BadgeTheme): string {
  const base = origin.replace(/\/+$/, "");
  return `<a href="${escapeAttr(toolUrl(base, tool.slug))}" target="_blank" rel="noopener"><img src="${base}${badgePath(theme)}" alt="${escapeAttr(`${tool.name} is listed on Celpare`)}" width="${BADGE.width}" height="${BADGE.height}"></a>`;
}

/* ---------------------------------------------------------------- profile */

export type ProfileParts = {
  tagline: string;
  description: string;
  logoUrl: string;
  screenshots: number;
  videos: number;
  pricing: string;
  pricingModel: string;
  tags: string;
  helpLinks: number;
};

export type ProfileItem = { label: string; why: string; done: boolean };

/* The order is what helps a visitor most first. */
export function profileItems(p: ProfileParts): ProfileItem[] {
  const has = (v: string) => v.trim() !== "";
  return [
    { label: "Logo", why: "People recognise you in search and in shared links.", done: has(p.logoUrl) },
    { label: "Tagline", why: "One line that says what the tool does.", done: has(p.tagline) },
    { label: "Full description", why: "At least a few sentences: who it is for and what it does.", done: p.description.trim().length >= 200 },
    { label: "Screenshots", why: "Two or more, so people see the product before they click.", done: p.screenshots >= 2 },
    { label: "Pricing", why: "The first question most people ask.", done: has(p.pricingModel) && has(p.pricing) },
    { label: "Video", why: "A short demo of the tool in use.", done: p.videos >= 1 },
    { label: "Hashtags", why: "They help Celpare Search find you.", done: has(p.tags) },
    { label: "Demo or documentation link", why: "Somewhere to try it or learn more.", done: p.helpLinks >= 1 },
  ];
}
