# gmail-decision-filter

A fast Gmail filter that runs in Google Apps Script and uses a decision model instead of brittle regexes or slow LLMs.

Most email filters fail in two ways. Regexes miss anything rephrased and break on edge cases. General LLMs are slow and overconfident—they'll say 0.95 when they're guessing.

System-1 decision models like **Cloudflare Clef** and **Typesafe Jev** are built for this. You send them the email and a few header signals; they return calibrated probabilities in ~110 ms.

## What it does

* **Routes mail to your own labels.** By default: cold pitches → `Cold Email` (archived), promos/updates → `Promos & Updates` (archived), job applicants → `Inbound Apps` (archived), editorial newsletters → `Newsletter` (kept in inbox). You can rename, toggle, or change archive behavior for any category in Settings.
* **Hotswaps providers.** Use Cloudflare Clef (free up to 10,000 neurons/day via a tiny Worker proxy), Typesafe Jev, OpenAI, Anthropic, Gemini, or any OpenAI-compatible endpoint. Set an optional fallback provider so nothing drops if one goes down.
* **Reads header tells, not just prose.** Checks Gmail API OAuth GCP project IDs (e.g., ChatGPT `77377267392`, Claude/Gmail MCP `101988054943`, HubSpot `466680526474`), SMTP sequencers (`ESMTPSA`), plain-text-only API sends, fake `Re:` subjects without `In-Reply-To`, and active 30-day calendar invites with the sender's domain.
* **Badges `AI-Written` without archiving.** Verified AI-connector sends are tagged deterministically from headers; copy-pasted drafts are tagged only above a configurable threshold and minimum word count.
* **Runs every minute without burning quota.** Uses Gmail's History API (`~0.5–1.5s` on idle runs) and falls back to search if not enabled.
* **Learns both ways.** Remove a label and the sender is allowlisted. Manually label a missed cold email and it learns the domain and GCP project ID. Reply to a thread and it strips `Cold Email`.

## Setup

1. Open [script.google.com](https://script.google.com) → **New project**.
2. Paste [`gas/Code.gs`](./gas/Code.gs) into `Code.gs`.
3. Add an HTML file named `Settings` and paste [`gas/Settings.html`](./gas/Settings.html).
4. Under **Services**, click **+** → **Gmail API** → **Add** (unlocks fast History API polling).
5. **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Only myself`).
6. Open the Web App URL, pick a provider, and save.

### Optional: Free Cloudflare Clef proxy

If you want `@cf/cloudflare/clef` (27B, ~110 ms, free under Cloudflare's daily Workers AI allowance):

```bash
cd workers/clef-proxy
cp wrangler.toml.example wrangler.toml
# set your account_id in wrangler.toml
npx wrangler deploy
openssl rand -hex 32 | npx wrangler secret put AUTH_TOKEN
```

Pick **Cloudflare Clef (Worker Proxy)** in Settings, paste the Worker URL and token, and click **Test connection**.

## Test before turning off dry run

New installs start in 24-hour dry run (labels only, no archiving). You can also run `backtestRecent()` in the Apps Script editor to score your last 25 emails read-only.

```bash
node --test tests/pipeline.test.js
```

## License

MIT. Inspired by [cold-email-killer](https://github.com/christianmat/cold-email-killer) and *SAIDI in the Inbox*.
