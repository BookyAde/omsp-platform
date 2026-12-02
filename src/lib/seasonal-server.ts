/**
 * lib/seasonal-server.ts
 *
 * Server-only reader for the seasonal theme settings. Cached for a minute
 * and cleared immediately when an admin saves (see the settings API).
 */

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase";
import {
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
      // Most likely the settings table is not created yet. Use the default
      // schedule so the seasonal theme still runs on its own dates.
      console.error("Seasonal settings read failed:", error.message);
      return normalizeSeasonalSettings(null);
    }

    return normalizeSeasonalSettings(data?.value);
  } catch (err) {
    console.error("Seasonal settings read failed:", err);
    return normalizeSeasonalSettings(null);
  }
}

export const getSeasonalSettings = unstable_cache(
  readSeasonalSettings,
  ["seasonal-settings"],
  { revalidate: 60, tags: [SEASONAL_CACHE_TAG] }
);
