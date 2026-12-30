import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyLink } from "@/components/ui/copy-link";
import { FormAlert } from "@/components/ui/field";
import { DeveloperShell } from "@/components/developer/developer-shell";
import { ModeOff } from "@/components/developer/mode-off";
import { AnnouncementCard, BadgeCard } from "@/components/developer/share-kit";
import { announcements, profileItems, toolUrl } from "@/content/share-kit";
import { gate, getToolForEdit } from "@/lib/developer/queries";
import { siteUrl } from "@/lib/email/layout";

export const metadata: Metadata = {
  title: "Share your tool",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/*
  Where a submission lands, and where its owner comes back to share it
  (founder, 2026-12-30): what the profile still needs, the public link, a ready
  announcement and the "Listed on Celpare" badge.

  The link, announcement and badge appear only once the tool is approved.
  Before that its page is a 404 and "listed on Celpare" would not be true.
*/
export default async function ShareToolPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { gate: g, db } = await gate();
  const { id } = await params;

  if (g.state === "signed-out") redirect(`/get-started?next=${encodeURIComponent(`/developer/tools/${id}/share`)}`);
  if (g.state === "mode-off") return <ModeOff />;
  if (g.state === "needs-onboarding") redirect("/developer");

  const found = await getToolForEdit(db!, g.userId, id);
  /* Not yours, or not there: the same answer, as on the edit page. */
  if (!found || found.status === "rejected") notFound();

  const v = found.values;
  const text = (k: string) => (typeof v[k] === "string" ? (v[k] as string) : "");
  const count = (k: string) => (Array.isArray(v[k]) ? v[k].length : 0);

  const live = found.status === "approved";
  const editable = found.status !== "pending";
  const tool = { name: text("name"), slug: found.slug, tagline: text("tagline") || null };
  const origin = siteUrl();
  const url = toolUrl(origin, found.slug);

  const items = profileItems({
    tagline: text("tagline"),
    description: text("description"),
    logoUrl: text("logoUrl"),
    screenshots: count("screenshotUrl"),
    videos: count("videoUrl"),
    pricing: text("pricing"),
    pricingModel: text("pricingModel"),
    tags: text("tags"),
    helpLinks: [text("demoUrl"), text("docsUrl")].filter(Boolean).length,
  });
  const done = items.filter((i) => i.done).length;
  const complete = done === items.length;

  const profile = (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-[18px] font-semibold">
          {complete ? "Your profile is complete" : "Complete your profile"}
        </h2>
        <span className="text-[14px] tabular-nums text-muted">
          {done} of {items.length}
        </span>
      </div>
      {complete ? null : (
        <>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {items.map((i) => (
              <li key={i.label} className="flex gap-2.5 text-[14px]">
                {i.done ? (
                  <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                )}
                <span className="min-w-0">
                  <span className="font-medium">{i.label}</span>
                  <span className="sr-only">{i.done ? ", done" : ", missing"}</span>
                  {i.done ? null : <span className="block text-[13px] leading-relaxed text-muted">{i.why}</span>}
                </span>
              </li>
            ))}
          </ul>
          {editable ? (
            <ButtonLink href={`/developer/tools/${found.id}/edit`} variant="outline" size="sm" className="mt-5">
              Add what is missing
            </ButtonLink>
          ) : (
            <p className="mt-5 text-[13px] leading-relaxed text-muted">
              It cannot be edited while it is in review. You can add the rest as soon as there is a decision.
            </p>
          )}
        </>
      )}
    </Card>
  );

  return (
    <DeveloperShell
      title={live ? `Share ${tool.name}` : tool.name}
      lead={
        live
          ? "Your page is live. Start with the people who already use your tool."
          : "Your link, a ready announcement and a badge for your website appear here once your tool is approved."
      }
      verified={g.profile.verified}
      backHref="/developer/tools"
      backLabel="Back to My Tools"
    >
      <div className="space-y-5">
        {!live && (await searchParams).sent === "1" ? (
          <FormAlert tone="success">
            Sent. {tool.name} is with Celpare for review. A reviewer writes to your owner email to confirm you represent
            it, and you get an email when there is a decision.
          </FormAlert>
        ) : null}

        {live ? (
          <>
            <Card>
              <h2 className="font-display text-[18px] font-semibold">Your link</h2>
              <CopyLink url={url} label={`Link to ${tool.name}`} className="mt-3" />
              <ButtonLink href={`/tools/${found.slug}`} variant="outline" size="sm" className="mt-3">
                View your page
              </ButtonLink>
            </Card>
            {complete ? null : profile}
            <AnnouncementCard items={announcements(tool, url)} url={url} />
            <BadgeCard tool={tool} origin={origin} />
            {complete ? profile : null}
          </>
        ) : (
          profile
        )}
      </div>
    </DeveloperShell>
  );
}
