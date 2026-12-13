type LegalPageInput = {
  title: string;
  description: string;
  body: string;
};

export function legalPage({ title, description, body }: LegalPageInput) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <meta name="description" content="${description}" />
    <title>${title} · Centuro</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #09090b;
        --panel: #111113;
        --border: #27272a;
        --fg: #f4f4f5;
        --muted: #a1a1aa;
        --gold: #f5c542;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: radial-gradient(70% 55% at 50% 0%, rgba(245, 197, 66, 0.09), transparent 65%), var(--bg);
        color: var(--fg);
        font: 15px/1.65 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
      }
      main { width: min(720px, calc(100% - 40px)); margin: 0 auto; padding: 54px 0 72px; }
      header { display: flex; align-items: center; gap: 11px; margin-bottom: 42px; }
      .coin {
        display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%;
        background: radial-gradient(circle at 32% 24%, #fff3b0, #f5c542 38%, #b77908 100%);
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4), 0 6px 24px rgba(245, 197, 66, 0.14);
        color: #2b1a00; font-size: 20px; font-weight: 800; line-height: 1;
      }
      .brand { font-size: 15px; font-weight: 650; letter-spacing: -0.02em; }
      .brand span { color: var(--muted); font-weight: 450; }
      .kicker { color: var(--gold); font-size: 11px; font-weight: 650; letter-spacing: 0.14em; text-transform: uppercase; }
      h1 { margin: 8px 0 0; font-size: clamp(29px, 5vw, 42px); line-height: 1.05; letter-spacing: -0.045em; }
      .lead { margin: 18px 0 30px; color: #d4d4d8; font-size: 16px; }
      h2 { margin: 30px 0 8px; font-size: 16px; letter-spacing: -0.02em; }
      p { margin: 8px 0; color: var(--muted); }
      code { padding: 1px 5px; border: 1px solid var(--border); border-radius: 5px; background: var(--panel); color: #e4e4e7; font-size: 0.9em; }
      .meta { margin-top: 34px; padding-top: 18px; border-top: 1px solid var(--border); font-size: 12px; }
      nav { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 30px; font-size: 12px; }
      a { color: var(--fg); text-underline-offset: 3px; }
      a:hover { color: var(--gold); }
      @media (max-width: 520px) { main { padding-top: 32px; } header { margin-bottom: 30px; } }
    </style>
  </head>
  <body>
    <main>
      <header>
        <span class="coin" aria-hidden="true">C</span>
        <div class="brand">Centuro <span>· Local app</span></div>
      </header>
      <div class="kicker">Legal</div>
      <h1>${title}</h1>
      ${body}
      <nav>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href="/">Back to Centuro</a>
      </nav>
    </main>
  </body>
</html>`;
}
