import type { Doc } from "../types";

/*
  Subprocessors, version 1.0 (phase LEGAL, 2026-10-07). Regions checked on
  2026-10-07: Supabase eu-west-1, Upstash eu-west-1 (console), Resend sending
  region eu-west-1, Sentry de.sentry.io. Serper publishes no location.
*/

export const subprocessors: Doc = {
  slug: "subprocessors",
  title: "Subprocessors",
  description: "Every company that processes personal data for Celpare, what it receives, and where.",
  version: "1.5",
  effective: "2026-12-29",
  summary: [
    "These are the service providers Celpare uses to run. Each receives only what it needs for its job.",
    "When this list changes, the version and date above change.",
  ],
  sections: [
    {
      id: "list",
      heading: "1. Current subprocessors",
      blocks: [
        {
          table: {
            head: ["Company", "Purpose", "Personal data it receives", "Location"],
            rows: [
              ["Supabase", "Database, authentication and file storage", "All account data, content, messages and files described in the [Privacy Policy](/legal/privacy)", "Ireland (EU), AWS eu-west-1"],
              ["OpenRouter, and the AI model provider it routes to", "Writing Ask Celpare answers", "Questions, recent chat messages and retrieved facts. No name, email or account id", "United States"],
              ["Serper", "Web search for Ask Celpare", "Search terms, only when web search runs", "Outside the EU, location not published"],
              ["Upstash", "Rate limits and counters", "Hashed keys derived from account ids, cookies and network addresses", "Ireland (EU), eu-west-1"],
              ["Statsig (Amplitude)", "Counting visits and product events (page views, sign ups, Ask questions, checkouts, payments), and session recordings", "Pages opened, linking site, country, browser string, and an account id when signed in or an id that changes daily when signed out. Session recordings with all text and form fields hidden. Never names, emails or the words of a question. Recordings are sent from your browser, so Statsig receives its network address", "United States"],
              ["Sentry", "Error and performance monitoring, and session recordings", "Technical details of errors, browser and page, an account id when signed in, and session recordings with all text and form fields hidden. No content, request bodies or cookies", "Germany (EU)"],
              ["Resend", "Sending account and notification emails", "Email address, name, and the email content", "Sending region Ireland (EU)"],
              ["Forward Email", "Receiving email sent to celpare.com addresses and forwarding it to Celpare", "Whatever you write to us", "United States"],
              ["Cloudflare", "Domain name service, Turnstile bot check, and hosting once Celpare is live", "Network address and browser signals for the bot check; request data for hosting", "Global network"],
              ["Google Cloud", "Turning voice search recordings into text, only when voice search is switched on and you press the microphone", "The recording, briefly. Not stored by Celpare. No name, email or account id", "EU (eu multi-region) for English, Netherlands (europe-west4) for Somali"],
              ["Google", "Sign in with Google, when you choose it", "Google confirms your identity and shares your name, email and picture with Celpare", "Global"],
              ["SifaloPay", "Taking card and mobile money payments for paid plans and sponsorship", "A Celpare order id and the price. You give your name, contact and payment details to SifaloPay yourself on its page. We send no name or email", "Location not published. Serves East Africa"],
            ],
          },
        },
      ],
    },
    {
      id: "links",
      heading: "2. Their privacy policies",
      blocks: [
        {
          list: [
            "[Supabase](https://supabase.com/privacy)",
            "[OpenRouter](https://openrouter.ai/privacy)",
            "[Serper](https://serper.dev/privacy)",
            "[Upstash](https://upstash.com/trust/privacy.pdf)",
            "[Statsig](https://www.statsig.com/privacy)",
            "[Sentry](https://sentry.io/privacy/)",
            "[Resend](https://resend.com/legal/privacy-policy)",
            "[Forward Email](https://forwardemail.net/en/privacy)",
            "[Cloudflare](https://www.cloudflare.com/privacypolicy/)",
            "[Google](https://policies.google.com/privacy)",
            "[SifaloPay](https://sifalopay.com/)",
          ],
        },
      ],
    },
  ],
  changes: [
    { version: "1.5", date: "2026-12-29", note: "SifaloPay replaces NOWPayments for paid plan and sponsorship payments." },
    { version: "1.4", date: "2026-11-15", note: "Statsig and Sentry now also receive masked session recordings." },
    { version: "1.3", date: "2026-11-11", note: "Added Statsig, for counting visits and product events without cookies." },
    { version: "1.2", date: "2026-11-10", note: "NOWPayments replaces Payoneer for paid plan and sponsorship payments." },
    { version: "1.1", date: "2026-11-07", note: "Added Payoneer, for paid plan invoices and payments." },
    { version: "1.0", date: "2026-10-07", note: "First version." },
  ],
};
