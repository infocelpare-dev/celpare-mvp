/*
  Moves Ask Celpare's model and key from .env.local to the live Worker, for
  when the Cloudflare dashboard will not save them. The founder runs it:

    npx wrangler login
    node scripts/push-ask-secrets.mjs          (--check stops before Cloudflare)

  The values go to wrangler through stdin, never as arguments and never to the
  screen, and only these two names are read. Both are tried against OpenRouter
  first, so a bad key cannot replace a working one.
*/
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const NAMES = ["OPENROUTER_API_KEY", "OPENROUTER_MODEL"];
const WORKER = "celpare";

function fail(message) {
  console.error(`Stopped, nothing was changed: ${message}`);
  process.exit(1);
}

const file = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const values = {};
for (const name of NAMES) {
  const line = file.split(/\r?\n/).filter((l) => l.startsWith(`${name}=`)).at(-1);
  const value = line?.slice(name.length + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
  if (!value) fail(`${name} is empty in .env.local.`);
  values[name] = value;
}
if (!values.OPENROUTER_MODEL.endsWith(":free")) fail("OPENROUTER_MODEL is not a free model (D229).");

const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
  method: "POST",
  signal: AbortSignal.timeout(45_000),
  headers: { authorization: `Bearer ${values.OPENROUTER_API_KEY}`, "content-type": "application/json" },
  body: JSON.stringify({
    model: values.OPENROUTER_MODEL,
    max_tokens: 20,
    reasoning: { enabled: false },
    messages: [{ role: "user", content: "Reply with the word ok." }],
  }),
}).catch((e) => fail(`OpenRouter could not be reached (${e.message}).`));
if (!res.ok) fail(`OpenRouter answered ${res.status} for this key and model.`);
console.log(`The key works with ${values.OPENROUTER_MODEL}.`);
if (process.argv.includes("--check")) process.exit(0);

const wrangler = new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url);
const run = spawnSync(
  process.execPath,
  ["--dns-result-order=ipv4first", decodeURIComponent(wrangler.pathname).replace(/^\/([A-Za-z]:)/, "$1"), "secret", "bulk", "--name", WORKER],
  { input: JSON.stringify(values), stdio: ["pipe", "inherit", "inherit"] },
);
if (run.status !== 0) fail("Cloudflare did not accept them. Run `npx wrangler login`, then try again.");
console.log("Done. Ask Celpare on celpare.com now uses this key and model.");
