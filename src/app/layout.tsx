import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { redirect } from "next/navigation";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { CoinSplash } from "@/components/coin-splash";
import { FinanceProvider } from "@/components/finance-provider";
import { PwaRegister } from "@/components/pwa-register";
import { Toaster } from "@/components/toast";
import { getFreebuff, isFreebuffConfigured } from "@/lib/freebuff";
import { claimOwner, readOwnerSub } from "@/lib/server/vault";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Centuro — Your money, with a plan",
    template: "%s · Centuro",
  },
  description:
    "A self-hosted personal finance app for Ireland. Connect your own bank through Enable Banking and turn real spending into a clear savings plan.",
  applicationName: "Centuro",
  keywords: [
    "personal finance",
    "savings goals",
    "Enable Banking",
    "open banking",
    "Revolut",
    "AIB",
    "Ireland",
    "budgeting",
  ],
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Centuro",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#060b09" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const dynamic = "force-dynamic";

const themeScript = `(function(){try{var stored=localStorage.getItem("centuro.theme");if(!stored){var legacy=localStorage.getItem("coinage.theme");if(legacy){stored=legacy;localStorage.setItem("centuro.theme",legacy);}}if(!stored)stored=localStorage.getItem("aura.theme");var dark=stored?stored==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",dark);document.documentElement.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const hosted = isFreebuffConfigured();

  if (hosted) {
    const user = await getFreebuff().getUser();
    if (!user) redirect("/auth/freebuff/signin?returnTo=%2F");

    const owner = (await readOwnerSub()) ?? (await claimOwner(user.sub));
    if (owner !== user.sub) {
      return (
        <html lang="en" suppressHydrationWarning>
          <body className="min-h-screen bg-background font-sans text-foreground">
            <main className="mx-auto flex min-h-screen max-w-lg flex-col items-start justify-center gap-4 px-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Private instance
              </p>
              <h1 className="text-2xl font-semibold tracking-[-0.03em]">
                This Centuro instance is already claimed.
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Bank credentials are bound to the account that created this instance. Sign in with
                that Freebuff account, or ask the owner for access.
              </p>
              <form action="/auth/freebuff/signout" method="post">
                <button
                  type="submit"
                  className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Sign out
                </button>
              </form>
            </main>
          </body>
        </html>
      );
    }
  }

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <noscript>
          <style>{`.coin-splash{display:none!important}`}</style>
        </noscript>
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground">
        <FinanceProvider>
          <AppShell hosted={hosted}>{children}</AppShell>
          <CoinSplash />
        </FinanceProvider>
        <Toaster />
        <PwaRegister />
      </body>
    </html>
  );
}
