/*
  The third source, alongside the tool catalogue and web search.

  Ask Celpare has to be able to answer questions about Celpare itself: what it
  is, what the plans are, how the assistant works, what it can and cannot see.
  Without this it can recommend 54 tools and still not answer "what is Celpare",
  which is the first thing a new visitor asks.

  Written as facts rather than prose, and drawn from docs/context so there is
  one source of truth. When a plan or a claim changes, change it here and in the
  doc it came from.

  This is Celpare's own documentation, so it is trusted content and sits with
  the product rules in the prompt. Web results do not: those are untrusted and
  go below the safety rules.
*/

export type DocSection = {
  id: string;
  title: string;
  /* Matched against the question. Cheap keyword retrieval rather than
     embeddings: there are a dozen sections, so a vector index would be
     machinery around a list. Revisit if this grows past about fifty. */
  keywords: string[];
  body: string;
};

export const CELPARE_DOCS: DocSection[] = [
  {
    id: "what-is-celpare",
    title: "What Celpare is",
    keywords: ["what is celpare", "about celpare", "celpare", "what do you do", "who are you", "what can you do", "purpose"],
    body: `Celpare is a platform for discovering, comparing, researching and recommending AI tools, models and software. Its tagline is "Right tool. Right result." It answers one question: what is the right AI tool, model or resource for what I want to accomplish. The product loop is Discover, Search, Explore, Ask, Compare, Choose, Use, Share.`,
  },
  {
    id: "surfaces",
    title: "What Celpare offers",
    keywords: ["features", "surfaces", "sections", "what does celpare have", "explore", "compare", "directory", "community", "profile", "follow", "followers"],
    body: `Celpare has seven surfaces. Community is the home feed. Search covers tools, models, companies, resources, posts, people and categories. Explore is discovery without a target: trending and new tools, popular discussions, categories. Ask Celpare is this assistant. Compare puts tools side by side on features, pricing, strengths, weaknesses and platform support. Recommendations learn from what you search, view and save. The directory holds structured records for AI tools and models. Ask Celpare, the tool directory and profiles are live. The community feed and Explore and Compare are still being built.`,
  },
  {
    id: "ask-celpare",
    title: "How Ask Celpare works",
    keywords: ["how do you work", "how does ask celpare work", "where do you get", "your sources", "how do you know", "chatbot", "assistant", "what model", "which model", "powered by"],
    body: `Ask Celpare answers from three sources: the Celpare tool catalogue, this documentation, and a web search when a question needs current information. It only answers on AI tools, models, technology and SaaS. It recommends products from the Celpare catalogue rather than inventing them, and says when the catalogue has no good match rather than guessing. It runs on Nemotron 3 Ultra through OpenRouter, behind a gateway that handles limits, filtering and retrieval. The model can be changed without changing the product.`,
  },
  {
    id: "ai-boundary",
    title: "What the assistant can and cannot see",
    keywords: ["privacy", "data", "can you see", "what do you know about me", "my data", "security", "read my"],
    body: `The assistant can read public tool information only: name, description, features, pricing, categories, tags, ratings, public reviews, supported platforms, official website and documentation links. It can never read user accounts, email addresses, developer analytics, payments, subscriptions, API keys, internal notes, admin data, reports or logs. That boundary is enforced by the database returning only those fields, not by instructions in a prompt, so it holds even if somebody talks the model into asking for more.`,
  },
  {
    id: "plans",
    title: "Plans and pricing",
    keywords: ["pricing", "price", "plan", "plans", "cost", "subscription", "free", "pro", "premium", "how much", "upgrade", "limits", "quota", "sponsor", "sponsorship"],
    body: `Every account starts on the Free plan. There are three plans for people. Free includes the assistant, tool pages, community access, trending tools and up to 5 saved tools. Pro at 7.99 US dollars a month adds more messages, up to 15 saved tools, 10 collections, advanced filters, advanced comparison and priority recommendations. Premium at 19.99 a month adds Deep match, unlimited saved tools and collections, and exclusive AI ranking. Developer plans are separate: Free with up to 2 tools, Pro at 20 a month with up to 5 tools, analytics and better placement, and Elite at 50 a month with unlimited tools, the developer badge, and the right to request a verified blue tick, which Celpare reviews before granting. Plans are paid by debit or credit card on a SifaloPay page, monthly or yearly, and do not renew by themselves. A full refund is available within 24 hours of the payment. Separately, a developer can sponsor a tool for 149.99 a month: it goes in a labelled Sponsored slot, only when it matches what was asked, and never changes the normal ranking. An active sponsorship also gives developer analytics and the blue tick request. Current prices are on the pricing page.`,
  },
  {
    id: "ask-limits",
    title: "Assistant usage limits",
    keywords: ["how many messages", "limit", "run out", "rate limit", "quota", "daily", "reset", "used up"],
    body: `Message limits are per day and reset at midnight. Asking needs an account, which is free to create. Free accounts get 25 a day, Pro 150 and Premium 500. Longer answers and more conversation history come with the higher plans. Searching the Celpare catalogue is always on. Web search is available to any account, on any plan. Deep match, which compares catalogue tools and checks the web before giving the best fit or a build roadmap, is Premium only.`,
  },
  {
    id: "accounts",
    title: "Accounts and signing in",
    keywords: ["sign up", "signup", "log in", "login", "account", "register", "google", "password", "verify"],
    body: `You can look around Celpare signed out: the feed, Explore, Compare and every tool and model page. Asking the assistant needs a free account, which also keeps your chats and saved tools. Sign up with Google, or with a name, email and password confirmed by a six digit code. There is one account type for everybody; developer mode is a switch on your profile rather than a separate signup. Turning it on opens a developer workspace where you can submit AI tools and models to the catalogue and track their review. Every submission is reviewed by Celpare before it is published, and a developer cannot approve or verify their own. You cannot turn developer mode off once you have submitted something. Your profile lives at /profile and its public version at /u/your-username, which anyone can read signed out. You can set a display name, username, bio, location, website, AI interests and skills, and follow other people. What you save and what you like are private to you. Profile pictures cannot be uploaded yet: it is the picture from the account you signed in with, or your initials.`,
  },
  {
    id: "submitting",
    title: "Listing a tool on Celpare",
    keywords: ["submit", "my tool on celpare", "list my tool", "add my tool", "developer", "publish", "get listed", "my product"],
    body: `Submissions are open. To list a tool: 1. Create a Celpare account or log in. 2. Turn on developer mode on your profile and accept the developer terms. 3. Open the developer workspace at /developer and choose Submit a tool (/developer/submit). 4. Fill in the basic information, the links and media, then review and submit. AI models are submitted from the same workspace. Celpare reviews every submission before it is published, and you can follow its status there: pending, changes required, approved or rejected.`,
  },
  {
    id: "catalogue",
    title: "The tool catalogue",
    keywords: ["catalogue", "catalog", "how many tools", "your database", "what tools", "listed", "directory"],
    body: `The catalogue currently holds 54 curated AI tools across eight categories: chat and reasoning, coding, image generation, video, voice and audio, search and research, automation, and backend and data. Every record stores its source and the date it was added. Ratings are empty because there are no reviews yet, and Celpare shows that as "not rated yet" rather than inventing a score.`,
  },
  {
    id: "scope",
    title: "What the assistant will not answer",
    keywords: ["why wont you", "refuse", "off topic", "cannot answer", "not allowed"],
    body: `Ask Celpare only covers AI tools, AI models, software, developer technology and SaaS. It will not answer on other subjects such as weather, politics, medicine, sport or general trivia. That is a product decision, not a limitation of the model.`,
  },
];

/*
  Retrieval. Score each section by how many of its keywords appear in the
  question, weighted by keyword length so "pricing" beats "the".
*/
export function searchDocs(question: string, limit = 3): DocSection[] {
  const q = question.toLowerCase();

  const scored = CELPARE_DOCS.map((section) => {
    let score = 0;
    for (const kw of section.keywords) {
      if (q.includes(kw)) score += kw.length;
    }
    return { section, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.section);
}

/* Does this question look like it is about Celpare itself rather than about
   tools in general? Used to decide whether to spend retrieval on docs. */
export function looksLikeAboutCelpare(question: string): boolean {
  const q = question.toLowerCase();
  if (q.includes("celpare")) return true;
  return /\b(you|your|this (site|app|platform|service))\b/.test(q) &&
    /\b(work|do|answer|know|see|read|cost|price|plan|limit|source|model)\b/.test(q);
}
