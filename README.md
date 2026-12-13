# Centuro

A goals-first personal finance app for Ireland, built as a **self-hosted web app**. It reads **real accounts** through the Enable Banking API, using **your own Enable Banking application** — not a shared Centuro account.

## Windows: one-click local app

The ready-to-run build is `release/Centuro-Windows.zip`. Unzip it, then double-click `Centuro.exe`. It starts a private server on `127.0.0.1`, opens Centuro in its own native window with a custom black title bar, and creates a desktop shortcut. The window uses the Microsoft Edge WebView2 runtime included with current Windows installations. No Node.js, Docker or developer tools are needed on the target PC.

The Windows build is the supported product. It is local-only: a phone or another computer cannot open it, and the hosted deployment is not part of this build.

Everything stays on that computer in `%LOCALAPPDATA%\Centuro\data`. There is no Centuro account, no cloud sync and no public URL. Use it only with your own bank accounts; each person who wants Centuro runs their own copy and connects their own Enable Banking application. The Windows package is built with `scripts/build-local.ps1`.

Set a savings goal, choose where the money should come from, and Coin turns your actual Revolut, AIB or other bank spending into a short, honest plan: what to cut, what to protect, and how long the goal will really take.

![Centuro](https://img.shields.io/badge/status-self--hosted-f5c542) ![Next.js](https://img.shields.io/badge/Next.js-16.4-000) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6) ![Data](https://img.shields.io/badge/data-private--vault-a78bfa)

## What's inside

- **Goals-first home** — create goals, see whether they are comfortable, within reach, steady, a stretch, or should be paused, based on the selected month's real income and spending.
- **Coin's plan** — reduce, protect and save moves calculated from the actual statement. No invented figures.
- **Real bank sync** — Enable Banking account information, read-only and revocable. Balances and transactions are cached in your private vault.
- **Spending** — search, filter by account, category or direction, and correct a category inline.
- **Smart import** — optional CSV/XLSX/XLS fallback for Revolut, AIB and generic exports, parsed entirely in the browser.
- **Ask Coin** — a grounded coach powered by your own Gemini API key, answering from the month's real numbers.
- **Installable PWA** — install the same local app from Edge or Chrome on this PC. No phone or separate native build.

## Why self-hosted

Centuro does not run one shared Enable Banking application for all its users. Each person runs their own Centuro instance, creates their own Enable Banking application, and connects their own accounts. The App ID, private key, consent and cached transactions stay in your private Centuro vault — R2 for the hosted setup, or `data/centuro.json` locally.

That is the difference between:

- **your own instance** — you are the account owner, using your own credentials; and
- **a public multi-user service** — other people's accounts pass through your application, which requires a commercial agreement with Enable Banking.

This repository implements the first model. For your own accounts, Enable Banking's **Restricted Production** mode is free: no company, card or commercial contract. It only returns accounts you link yourself. A public multi-user service still needs a commercial agreement and KYB; this repo does not grant that.

## Requirements

- Node.js 20.9+ (tested on Node 24)
- npm
- An Enable Banking account and application (free for personal use; public multi-user production requires a contract and KYB)
- A Gemini API key (Free Tier is allowed; paid billing is optional and only needed if you want Google's no-training terms for Paid Services)
- Optional: Docker and Docker Compose

## Run it locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On first launch Centuro sends you to `/setup`.

Production check:

```bash
npm run build
npm start
```

## First-run setup: connect your own bank

The setup screen walks through the same steps and shows the exact callback URL to copy.

1. **Create an Enable Banking account** at [enablebanking.com/sign-in](https://enablebanking.com/sign-in/). A new account is created on first sign-in.
2. **Register an application** in the Control Panel.
   - Choose **Production** to connect your real accounts. For personal use, use the free **Restricted** mode: it is activated by linking your own accounts. No company, card or commercial contract is required.
   - **Sandbox** only contains test banks, so it cannot show your real transactions.
   - Environment: **Production**. When asked for a key, choose **Generate in the browser**. No OpenSSL or certificate setup is needed.
   - Fill in the application form with:
     - **Name:** `Centuro`
     - **Description:** `Private local finance app for my own bank accounts. Read-only data through Enable Banking; everything stays on this PC.`
     - **Data protection email:** your own email address
     - **Privacy URL:** `http://127.0.0.1:3210/privacy`
     - **Terms URL:** `http://127.0.0.1:3210/terms`
   - These local legal links are enough for personal Restricted mode; Enable Banking does not verify them for that activation path. Keep Centuro running while you register. If the form rejects a localhost address, use any public page you control.
3. **Add the callback URL** to the application's allowed redirect URLs. Centuro shows it in the setup form. Enable Banking Production accepts only HTTPS callbacks, so the packaged app runs a small local HTTPS listener on port 3443 for this one route:

   ```text
   https://localhost:3443/api/bank/callback
   ```

   It proxies only `/api/bank/callback` to the app on `127.0.0.1:3210`; nothing is published to the internet. On first run Centuro creates a local certificate and trusts it for the current Windows user. It must match exactly — same scheme, host, port and path — in both Enable Banking and Centuro.

   For local development, use an HTTPS tunnel or another HTTPS address. Plain `http://localhost:3000` is rejected by Enable Banking Production. Sandbox accepts plain HTTP localhost, but it cannot show real accounts.
4. **Download the private key.** Enable Banking generates a `.pem` file in your browser. It is shown once. Keep it private.
5. **Upload the `.pem` file in Centuro** (or paste the key manually). The App ID is filled from the file name; check the country (for example `IE`) and press **Verify and save**. Centuro calls Enable Banking to check the credentials before storing them.
6. **Link your accounts in Enable Banking.** Open **API applications → your app → Link accounts**, then approve the accounts at your bank. This is what activates the free Restricted mode; only linked accounts are returned.
7. **Choose the same bank in Centuro** and approve read-only access. You return through the callback, and the first sync starts. Repeat the link and connect steps for each extra bank; Centuro keeps all of them connected at once.
8. **Connect Gemini.** Create a key in [Google AI Studio](https://aistudio.google.com/app/apikey). A Free Tier key is enough; billing is optional. Choose a model and paste the key into the final setup step. Centuro verifies it with Google, stores it only in the local vault and will not open the main app without it. Enable Banking is the connection service, not a bank; Centuro creates no bank account and no Centuro account. You connect a bank account you already own.

Centuro never asks for your online-banking password. It cannot move money, create payments or change your account.

### Sandbox vs production

| | Sandbox | Production (Restricted, personal) | Production (public service) |
| --- | --- | --- | --- |
| Money | Simulated | Real | Real |
| Cost | Free | Free for your own accounts | Commercial agreement |
| Activation | Automatic | Link your own accounts in the Control Panel | Contract and KYB |
| Use | Testing the flow | Your own real accounts | Other people's accounts |
| Public multi-user service | Not allowed | Not allowed | Requires an Enable Banking agreement |

Centuro's setup is designed for **one person connecting their own accounts**. Do not use another person's credentials or accounts.

## Phone and remote access

The Windows build is local-only. It listens on `127.0.0.1` and cannot be opened from a phone or another computer.

The server deployment sections below are developer options, not part of the Windows product. Do not use your own Enable Banking application to connect someone else's accounts; each person must use their own application and their own accounts, or Enable Banking must approve a commercial deployment.

## Docker

```bash
docker compose up -d --build
```

Open [http://localhost:3000](http://localhost:3000).

The vault is kept in the named volume `centuro-data`, mounted at `/app/data`. `docker compose down` keeps the volume; `docker compose down -v` deletes the keys and cached transactions. Revoke the consent in your bank as well if you are removing the instance.

To back up the vault:

```bash
docker run --rm -v centuro-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/centuro-vault.tgz -C /data .
```

For a bind mount instead, make sure the container user (UID 1001) can write to the host directory.

## Where your data lives

| Data | Local mode | Hosted mode |
| --- | --- | --- |
| Enable Banking App ID and private key | `data/centuro.json` (mode `0600`) | Private R2 vault, owner-only |
| Gemini API key | `data/centuro.json` (mode `0600`) | Private R2 vault, owner-only |
| Bank session, accounts, cached transactions | `data/centuro.json` | Private R2 vault, owner-only |
| Goals, category corrections, imported statements | Browser `localStorage` for this origin | Browser `localStorage` for this origin |

`CENTURO_DATA_DIR` changes the local vault directory; it defaults to `./data` next to the app. The directory is created on the first write and is excluded by `.gitignore`. Hosted mode uses R2 instead of the filesystem.

The vault contains a private key. Treat it as a secret: never commit it, email it, or expose it. In hosted mode it is stored in the private R2 bucket; in local mode in `data/centuro.json`. If you move a local install, copy the file securely or remove the credentials and connect again.

## Security notes

- **Hosted mode uses Sign in with Freebuff.** The first account to sign in becomes the owner; other accounts see a locked screen. The vault is stored in a private R2 bucket.
- **Local mode has no login screen.** Use it only on `localhost` or a trusted private network. Do not expose it directly to the public internet.
- The private key is used only by server-side API routes. It is never returned to the browser after it is saved.
- `/api/status` returns connection metadata only — no key, no session ID.
- Bank data is cached for 10 minutes to avoid hammering Enable Banking. **Sync now** forces a refresh.
- The service worker caches the app shell and static assets, never `/api/*` responses.
- Gemini is required. AI categorisation sends only merchant, cleaned description, date and amount; chat sends the selected month's context. No IBAN, account holder name, account ID or bank credentials are sent. Requests go directly from this PC to Google.

## How the bank connection works

1. Centuro signs a short-lived RS256 JWT with your application's private key.
2. `POST /auth` creates an authorisation link for the chosen bank.
3. You approve access inside the bank.
4. Enable Banking redirects to `/api/bank/callback` with a `code`.
5. Centuro exchanges the code with `POST /sessions` and stores the session and account list.
6. `GET /accounts/{id}/balances` and `/transactions` fill the local cache.

The flow follows Enable Banking's [account information quick start](https://enablebanking.com/docs/api/quick-start/). Only account information is used; payment initiation is not implemented.

Sessions are requested for 89 days. When consent expires, `/setup` asks you to reconnect; the old session cannot be refreshed without the bank's approval.

## Gemini AI (required)

Centuro uses Gemini for the coach and for AI transaction categories. It will not open the main app until a key is saved.

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Billing is optional. A Free Tier key works, but Google may use Free Tier prompts to improve its products; use a billing-enabled project if you need the no-training terms. Centuro cannot detect the billing tier from an API key and does not require billing.
3. In the final setup step, paste the key, choose `Gemini 3.8 Flash`, `Gemini 3.5 Flash-Lite` or `Gemini 3.1 Pro Preview`, and acknowledge the Free Tier notice. Centuro verifies the key and model with Google before saving.
4. The key is stored in the local vault (mode `0600`) and is never returned to the browser after saving. Chat requests go through [`src/app/api/chat/route.ts`](src/app/api/chat/route.ts); categorisation goes through [`src/app/api/ai/categorize/route.ts`](src/app/api/ai/categorize/route.ts). There is no Centuro cloud relay.

**What is sent:** categorisation sends an opaque local transaction id, merchant, cleaned description, date and amount. Chat sends the selected month's totals, categories, subscriptions, goals and recent transactions. Neither path sends IBAN, account holder name, account ID, bank password or the Enable Banking private key. Centuro redacts email addresses, long account-like numbers and IBAN-shaped strings before sending.

**Automatic AI:** on Home, choose **Automatic AI · On** to file new transactions as they appear, or leave it off and press **Analyse new** for a manual pass. The AI can use the built-in categories or create short custom categories and tags. Manual category corrections always win. Categorisation is capped at five concurrent requests and 15 starts per minute to stay within the 3.5 Flash-Lite Free Tier limit.

## Project map

```text
src/app/                         App Router pages and API routes
src/app/setup/                   First-run credentials and bank picker
src/app/connect-bank/            Connected bank, balances and sync controls
src/app/api/status/              Connection state (no secrets)
src/app/api/setup/               Save/verify credentials, remove them
src/app/api/bank/                Auth, callback, data, disconnect
src/app/api/ai/                  Gemini transaction categorisation
src/app/api/setup/ai/            Gemini key verification and storage
src/lib/server/gemini.ts         Server-only Gemini client
src/lib/gemini-models.ts         Gemini model presets
src/lib/server/vault.ts          Private vault (R2 or local JSON) with serialised writes
src/lib/server/enable-banking.ts JWT signing and API client
src/lib/server/bank-data.ts      Account/transaction normalisation and cache
src/components/finance-provider.tsx  Real data, goals, imports, sync
src/components/setup/            Setup wizard
public/sw.js                     PWA shell cache
Dockerfile, docker-compose.yml   Self-hosted image
```

## Limits

- EUR formatting. Multiple banks can stay connected at once; reconnecting one bank replaces only that bank's consent.
- The free Restricted mode only returns accounts you link in the Enable Banking Control Panel.
- Single-user by design. Hosted mode uses Freebuff sign-in and an owner claim; local mode has no login screen.
- No background sync; refresh is manual or on page load.
- Transaction history is requested for the last 365 days. Some banks, including AIB, expose only recent history; Centuro keeps older transactions cached locally.
- Categories are inferred from merchant text and can be corrected manually; corrections are stored in the browser.
- Imported statements and goals are per browser profile, not in the server vault.
- Enable Banking availability, activation and rate limits are outside Centuro's control.
- Gemini requires a working internet connection. A Free Tier key is allowed; billing is optional and cannot be verified by Centuro.
- Coin offers general money guidance, not regulated financial advice.

## Troubleshooting

| Symptom | Likely fix |
| --- | --- |
| “Enable Banking rejected the App ID or private key” | Recheck the App ID and the `.pem` file. Make sure the application is active and belongs to the same environment. |
| “Redirect URL is not allowed” | Add the exact HTTPS URL from setup to the application's redirect URLs; update both if the origin changes. Production rejects `http://` callbacks. |
| “Uses unsupported scheme” in Enable Banking | Use `https://localhost:3443/api/bank/callback`, not the old `http://127.0.0.1:3210/...` address. |
| No banks for the country | Check the two-letter country code and whether the app is sandbox or production. |
| Callback says the link is no longer valid | The state expired or the server restarted. Start the connection again. |
| Authorised but no accounts | In the free Restricted mode, link the accounts in Enable Banking first: API applications → your app → Link accounts. Only linked accounts are returned. |
| Empty transactions after connecting | The account may have no recent activity, or the bank is slow to publish it. Sync again or import a statement. |
| Bank login fails on a phone over HTTP | Use an HTTPS tunnel/domain for the callback; banks usually reject plain HTTP. |
| “Could not read the local connection status” | Check that the app can write to `CENTURO_DATA_DIR` / `./data`. |
| Gemini key rejected | Use a Gemini API key from Google AI Studio and confirm the selected model is available to that key. Billing is optional, so a working Free Tier key is enough. |
| Centuro opens Setup instead of Home | The bank or Gemini step is incomplete. Finish both; the app deliberately does not open without a Gemini key. |
| Consent expired | Open `/setup` and reconnect the bank. |

## Legal and privacy notes

- This project is for **personal, self-hosted use**. Offering account information to other people as a service requires the appropriate agreements and regulatory standing; the Enable Banking partner model does not remove that requirement.
- PSD2 consent is not, by itself, a GDPR legal basis. If you process someone else's bank data, you need a lawful basis, a privacy notice, purpose limitation and a deletion process.
- Do not upload statements or credentials that belong to someone else without their permission.
- Centuro is not affiliated with Enable Banking, Revolut, AIB or any other bank.

---

Built for Ireland. One instance, one person, your data.
