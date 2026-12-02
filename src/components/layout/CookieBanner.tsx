"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  getCookieConsent,
  onCookieSettingsReopen,
  setCookieConsent,
} from "@/lib/consent";

export default function CookieBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(getCookieConsent() === null);

    return onCookieSettingsReopen(() => setVisible(true));
  }, []);

  // The admin area only uses strictly necessary sign-in cookies.
  if (!visible || pathname.startsWith("/admin")) return null;

  function choose(choice: "accepted" | "essential") {
    setCookieConsent(choice);
    setVisible(false);
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-3xl rounded-2xl border border-ocean-700/60 bg-ocean-900/95 p-5 shadow-ocean-lg backdrop-blur sm:bottom-5"
    >
      <p className="text-sm leading-6 text-slate-200">
        We use essential cookies to run the site. With your permission we also
        use a visitor ID to see which pages are used, so we can improve OMSP.
        You can change this at any time.{" "}
        <Link href="/cookies" className="text-teal-300 underline underline-offset-2">
          Cookie Policy
        </Link>{" "}
        ·{" "}
        <Link href="/privacy" className="text-teal-300 underline underline-offset-2">
          Privacy Policy
        </Link>
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => choose("essential")}
          className="btn-ghost justify-center px-5 py-2.5 text-sm"
        >
          Essential only
        </button>

        <button
          type="button"
          onClick={() => choose("accepted")}
          className="btn-primary justify-center px-5 py-2.5 text-sm"
        >
          Accept all
        </button>
      </div>
    </div>
  );
}
