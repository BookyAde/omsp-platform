import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Young_Serif,
  Schibsted_Grotesk,
  Spline_Sans_Mono,
} from "next/font/google";

import "./globals.css";

import {
  SITE_FULL_NAME,
  SITE_DESCRIPTION,
  SITE_URL,
} from "@/lib/constants";

import { ToastProvider } from "@/components/ui/Toast";
import PublicActivityTracker from "@/components/monitoring/PublicActivityTracker";
import CookieBanner from "@/components/layout/CookieBanner";
import SeasonalDecor from "@/components/layout/SeasonalDecor";
import { getSeasonalSettings } from "@/lib/seasonal-server";
import { resolveSeasonalState } from "@/lib/seasonal";

// Display face: a sturdy, warm serif with a slightly nautical feel.
const youngSerif = Young_Serif({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: "400",
});

// Body face: a clear newspaper-style grotesk, easy to read at small sizes.
const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const splineMono = Spline_Sans_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: {
    default: `OMSP — ${SITE_FULL_NAME}`,
    template: "%s | OMSP",
  },

  description: SITE_DESCRIPTION,

  metadataBase: new URL(SITE_URL),

  openGraph: {
    type: "website",
    siteName: "OMSP",
    title: `OMSP — ${SITE_FULL_NAME}`,
    description: SITE_DESCRIPTION,
  },

  twitter: {
    card: "summary_large_image",
  },
};

// Re-check the date at least every five minutes so Auto mode flips on time.
export const revalidate = 300;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const seasonal = await getSeasonalSettings();
  const season = resolveSeasonalState(seasonal);

  return (
    <html
      lang="en"
      className={`${youngSerif.variable} ${schibsted.variable} ${splineMono.variable}`}
    >
      <body
        className="bg-ocean-950 text-white font-body antialiased"
        data-season={season.theme ?? undefined}
        data-season-intensity={season.active ? seasonal.intensity : undefined}
      >
        <ToastProvider>
          <Suspense fallback={null}>
            <PublicActivityTracker />
          </Suspense>

          {children}

          {season.active && season.theme && (
            <SeasonalDecor
              theme={season.theme}
              intensity={seasonal.intensity}
              greeting={seasonal.themes[season.theme].greeting}
            />
          )}

          <CookieBanner />
        </ToastProvider>
      </body>
    </html>
  );
}