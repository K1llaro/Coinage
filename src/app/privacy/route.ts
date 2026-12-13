import { legalPage } from "@/lib/legal-page";

export const dynamic = "force-dynamic";

const body = `
  <p class="lead">Centuro is a private, local application that runs on this computer. It is not a public service and does not create a Centuro account.</p>

  <h2>What Centuro accesses</h2>
  <p>When you connect a bank, Centuro uses your own Enable Banking application to request read-only account information: account names, balances and transactions. It never asks for your online banking password and cannot move money.</p>

  <h2>Where data is stored</h2>
  <p>Your Enable Banking application ID, private key, bank consent and cached account data are stored on this PC in <code>%LOCALAPPDATA%\\Centuro\\data</code>. Goals and imported statements are stored in this app's local browser profile. There is no Centuro cloud account, analytics or advertising.</p>

  <h2>Gemini AI</h2>
  <p>Centuro requires your own Gemini API key before the main app opens. The key is stored in the local vault with the rest of your private setup and is never returned to the browser after saving. Chat and AI categorisation requests go directly from this PC to Google's Gemini API; Centuro does not operate a relay or cloud database.</p>
  <p>AI categorisation sends only the merchant, a cleaned description, the date and the amount. It never sends your IBAN, account holder name, account ID, bank password or Enable Banking private key. Chat sends the selected month's totals, categories, goals and recent transactions so Coin can answer.</p>
  <p><strong>Training:</strong> Centuro requires your own Gemini API key and does not require paid billing. Under Google's Gemini API terms, Paid Services are not used to train Google's models or improve its products. A Free Tier key may have prompts used to improve Google products, and Centuro cannot promise no-training when Free Tier is used. Requests go directly from this PC to Google. Google may still process requests for safety, abuse prevention and legal compliance under its terms.</p>
  <p>You can replace the key in Setup at any time. Removing the local data folder removes the stored key.</p>

  <h2>Your controls</h2>
  <p>You can disconnect the bank, remove the credentials, delete the local data folder, and revoke access from Enable Banking at any time.</p>

  <h2>Contact</h2>
  <p>For data-protection questions, use the data protection email registered with this application in the Enable Banking Control Panel.</p>

  <p class="meta">Last updated: 4 November 2026.</p>
`;

export function GET() {
  return new Response(
    legalPage({
      title: "Privacy notice",
      description: "How the local Centuro app handles your data.",
      body,
    }),
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}
