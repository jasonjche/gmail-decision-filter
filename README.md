# gmail-decision-filter

Fast, calibrated Gmail triage and AI-origin detection powered by **System-1 decision models** (**Cloudflare Clef**, **Typesafe Jev**) or standard LLMs (**OpenAI**, **Anthropic**, **Gemini**, or any OpenAI-compatible endpoint) — running entirely inside your own Google Apps Script account.

## Why Decision Models Instead of Regex + LLMs?

* **Calibrated probabilities in ~110 ms:** System-1 decision models like **Cloudflare Clef** (`@cf/cloudflare/clef`, free under Cloudflare's 10,000 neurons/day) and **Typesafe Jev** (`~$0.00007`/email) return calibrated `noul` (yes/no) and `choice` probabilities in a single forward pass.
* **Hotswappable providers + automatic fallback:** Switch between Cloudflare Clef (Worker proxy or direct Workers AI REST), Typesafe Jev, OpenAI, Anthropic, Gemini, or a self-hosted endpoint in Settings — with optional automatic fallback if your primary provider errors.
* **Custom label routing:** Configure which Gmail label each category routes to and whether it archives out of your Inbox or stays in Inbox (`Cold Email`, `Promos & Updates`, `Newsletter`, `Inbound Apps`, or your own custom labels).
* **High-precision header & metadata signals:**
  * **Gmail API GCP Project IDs** (`Received: from <ID> named unknown by gmailapi.google.com`) — deterministically detects ChatGPT (`77377267392`), Claude/Gmail MCP (`101988054943`), HubSpot (`466680526474`), and other OAuth API senders.
  * **SMTP sequencer detection** (`by smtp.gmail.com with ESMTPSA`), **plain-text-only API sends**, and **fake `Re:` subjects** (no `In-Reply-To` header on a single-message thread).
  * **Active 30-day calendar domain protection** so colleagues from a company you're actively meeting with never get false-positived (while excluding shared event platforms like Luma, Calendly, and Eventbrite).
* **Hybrid `AI-Written` badge (label-only):** Never auto-archives on its own; flags verified AI-connector sends immediately via metadata and copy-pasted AI drafts via calibrated probability (`≥ 40` words).
* **Quota-safe 1-minute polling:** Uses Gmail's **History API** (`Gmail.Users.History.list`) so idle 1-minute runs complete in **~0.5–1.5s** instead of 5–10s (falls back automatically to `GmailApp.search` if the Advanced Gmail Service isn't enabled).
* **Bidirectional learning + read-only backtest:** Learns from both false positives (removing a label → allowlist) and false negatives (manually labeling `Cold Email` → learns domain & GCP ID), auto-unlabels threads you reply to, and includes `backtestRecent()` to evaluate on past mail without touching labels.

---

## Quick Start (5 Minutes)

### 1. Create the Google Apps Script Project
1. Go to [script.google.com](https://script.google.com) → **New project**.
2. Copy [`gas/Code.gs`](./gas/Code.gs) into `Code.gs`.
3. Click **+ → HTML**, name it `Settings`, and copy [`gas/Settings.html`](./gas/Settings.html) into `Settings.html`.
4. *(Recommended for ~10× faster 1-minute polling)* In the left sidebar under **Services**, click **+** → **Gmail API** → **Add**.
5. Click **Deploy → New deployment → Web app**:
   * **Execute as:** `Me`
   * **Who has access:** `Only myself`
6. Open the Web App URL to configure your provider, API key, thresholds, and label routing.

### 2. Optional: Free Cloudflare Clef Proxy Worker (`$0/mo`)
If you want to use **`@cf/cloudflare/clef`** (27B, ~110 ms, free under Cloudflare's 10,000 neurons/day) without managing a Workers AI token in Apps Script:

```bash
cd workers/clef-proxy
cp wrangler.toml.example wrangler.toml
# Edit wrangler.toml and set your Cloudflare account_id
npx wrangler deploy
openssl rand -hex 32 | npx wrangler secret put AUTH_TOKEN
```

Then in the **Settings** Web App, pick **Cloudflare Clef (Worker Proxy)**, paste your `https://gmail-clef-proxy.<subdomain>.workers.dev` URL and the generated `AUTH_TOKEN`, and click **Test connection**.

*(You can also pick **Typesafe Jev (Vercel AI Gateway)**, **Cloudflare Workers AI (Direct REST)**, **OpenAI**, **Anthropic**, **Google Gemini**, or any **OpenAI-compatible** endpoint directly in Settings without deploying a Worker.)*

---

## Testing & Backtesting Before Going Live

1. Run **Dry run: First 24h** (default) or **Always** in Settings while checking the **Recent decisions** log.
2. In the Apps Script editor, run `backtestRecent()` (100% read-only — modifies zero labels or inbox state) to inspect how your chosen provider scores your last 30 emails.
3. Run the local unit test suite:

```bash
node --test tests/pipeline.test.js
```

## Architecture

```
gas/
  Code.gs              # Decision pipeline, providers, History API polling, metadata signals, backtest
  Settings.html        # Self-contained Settings, Label Routing, and Recent Decisions web UI
workers/
  clef-proxy/
    index.js           # Optional 40-line Cloudflare Worker binding env.AI -> @cf/cloudflare/clef
    wrangler.toml.example
tests/
  pipeline.test.js     # Unit tests for rules, metadata extraction, provider parsing, and routing
```

## License

MIT. Inspired by [cold-email-killer](https://github.com/christianmat/cold-email-killer) and email forensics research (*SAIDI in the Inbox*).
