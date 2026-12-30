import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/*
  Redraws the stored copy signed out visitors get of one tool or model page.

  revalidatePath cannot do it here. On Workers those copies are files in R2 and
  Celpare runs without a tag cache, so the call is accepted and changes nothing:
  an owner's edit stayed invisible to the public until the next deploy, and so
  did a suspension (founder, 2026-12-30, reported by a tool owner).

  This is the request Next itself makes to redraw a page: the revalidate header
  carrying the build's private id, so nobody outside can send it. The Worker
  asks itself through its own binding. The old copy stays until the new one is
  stored, so a failed redraw leaves an old page and never an error page.

  Never throws, and does nothing outside Workers. Run it inside after().
*/

type SelfEnv = { WORKER_SELF_REFERENCE?: { fetch(input: string, init?: RequestInit): Promise<Response> } };

const TRIES = 3;

export async function refreshPublicPage(kind: "tool" | "model", slug: string): Promise<void> {
  /* Set by the OpenNext adapter when the Worker starts. */
  const id = process.env.NEXT_PREVIEW_MODE_ID;
  if (!id || !/^[a-z0-9.-]{1,80}$/.test(slug)) return;

  const path = `/${kind}s/${slug}`;
  try {
    const self = (getCloudflareContext().env as SelfEnv).WORKER_SELF_REFERENCE;
    if (!self) return;
    const url = new URL(path, process.env.NEXT_PUBLIC_SITE_URL || "https://celpare.com").toString();
    let status = 0;
    for (let i = 0; i < TRIES; i += 1) {
      const res = await self.fetch(url, {
        method: "HEAD",
        redirect: "manual",
        headers: { "x-prerender-revalidate": id, "user-agent": "celpare-refresh" },
      });
      status = res.status;
      /* A 404 or a redirect is a right answer too: suspended, or renamed. */
      if (status < 500) return;
    }
    console.error("[catalogue] public page could not be redrawn", path, status);
  } catch (err) {
    console.error("[catalogue] public page refresh failed", path, err);
  }
}
