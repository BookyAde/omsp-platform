/**
 * lib/seasonal-server.ts
 *
 * Server-only reader for the seasonal theme settings. Cached for a minute
 * and cleared immediately when an admin saves (see the settings API).
 */

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase";
import {
  DEFAULT_SEASONAL_SETTINGS,
  SEASONAL_SETTINGS_KEY,
  normalizeSeasonalSettings,
  type SeasonalSettings,
} from "@/lib/seasonal";

export const SEASONAL_CACHE_TAG = "seasonal-theme";

async function readSeasonalSettings(): Promise<SeasonalSettings> {
  try {
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", SEASONAL_SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      console.error("Seasonal settings read failed:", error.message);
      return { ...DEFAULT_SEASONAL_SETTINGS, mode: "off" };
    }

    return normalizeSeasonalSettings(data?.value);
  } catch (err) {
    console.error("Seasonal settings read failed:", err);
    // If settings cannot be read, fail quiet rather than break the site.
    return { ...DEFAULT_SEASONAL_SETTINGS, mode: "off" };
  }
}

export const getSeasonalSettings = unstable_cache(
  readSeasonalSettings,
  ["seasonal-settings"],
  { revalidate: 60, tags: [SEASONAL_CACHE_TAG] }
);
