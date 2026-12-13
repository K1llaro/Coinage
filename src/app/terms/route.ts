import { legalPage } from "@/lib/legal-page";

export const dynamic = "force-dynamic";

const body = `
  <p class="lead">Centuro is a private, local tool for personal financial planning. By using it, you agree to these terms.</p>

  <h2>Personal use</h2>
  <p>Use Centuro only with bank accounts you own or are authorised to access. Use your own Enable Banking application and keep its private key secure.</p>

  <h2>Not a bank or adviser</h2>
  <p>Centuro is software, not a bank, payment service or financial adviser. Balances, transactions and plans are informational and may be incomplete or delayed. Nothing in Centuro is financial, tax or legal advice.</p>

  <h2>Read-only access</h2>
  <p>Centuro requests account information only. It cannot initiate payments or move money.</p>

  <h2>Availability</h2>
  <p>The app is provided as is, without warranties. Bank connections depend on Enable Banking and your bank and may be unavailable or expire.</p>

  <h2>Third-party services</h2>
  <p>Your use of Enable Banking is also governed by Enable Banking's terms and privacy notice. Centuro also uses your own Google Gemini API key; Google's Gemini API terms and privacy terms apply to requests sent to that API. A Free Tier key is allowed, and Google may use Free Tier prompts to improve Google products. You remain responsible for the key you provide and for keeping any paid billing active if you choose a paid project.</p>

  <h2>Responsibility</h2>
  <p>You are responsible for reviewing transactions and for keeping your device and credentials secure. Do not use Centuro for accounts you are not entitled to access.</p>

  <p class="meta">Last updated: 3 November 2026.</p>
`;

export function GET() {
  return new Response(
    legalPage({
      title: "Terms of use",
      description: "Terms for the private, local Centuro app.",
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
