"use client";

import { reopenCookieSettings } from "@/lib/consent";

export default function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={reopenCookieSettings}
      className="text-xs text-slate-500 transition-colors hover:text-slate-300"
    >
      Cookie settings
    </button>
  );
}
