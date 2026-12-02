/**
 * lib/seasonal.ts
 *
 * Seasonal theme settings and the logic that decides whether the theme is
 * on. Pure functions, safe to import from server and client code.
 */

export type SeasonalMode = "off" | "auto" | "on";
export type SeasonalIntensity = "subtle" | "festive";

export type SeasonalSettings = {
  theme: "christmas";
  mode: SeasonalMode;
  /** Month and day as "MM-DD", inclusive. */
  start_date: string;
  /** Month and day as "MM-DD", inclusive. May fall in the next year. */
  end_date: string;
  intensity: SeasonalIntensity;
  greeting: string;
};

export const SEASONAL_SETTINGS_KEY = "seasonal_theme";
export const SEASONAL_TIME_ZONE = "Africa/Lagos";

export const DEFAULT_SEASONAL_SETTINGS: SeasonalSettings = {
  theme: "christmas",
  mode: "auto",
  start_date: "12-01",
  end_date: "01-05",
  intensity: "festive",
  greeting: "Merry Christmas and a joyful new year from all of us at OMSP.",
};

const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isMonthDay(value: unknown): value is string {
  return typeof value === "string" && MONTH_DAY.test(value);
}

/** Merge stored JSON with defaults, ignoring anything malformed. */
export function normalizeSeasonalSettings(raw: unknown): SeasonalSettings {
  const base = DEFAULT_SEASONAL_SETTINGS;

  if (!raw || typeof raw !== "object") return { ...base };

  const input = raw as Record<string, unknown>;

  return {
    theme: "christmas",
    mode:
      input.mode === "off" || input.mode === "on" || input.mode === "auto"
        ? input.mode
        : base.mode,
    start_date: isMonthDay(input.start_date) ? input.start_date : base.start_date,
    end_date: isMonthDay(input.end_date) ? input.end_date : base.end_date,
    intensity:
      input.intensity === "subtle" || input.intensity === "festive"
        ? input.intensity
        : base.intensity,
    greeting:
      typeof input.greeting === "string"
        ? input.greeting.trim().slice(0, 140)
        : base.greeting,
  };
}

/** Today's "MM-DD" in Lagos time, whatever the server's own time zone is. */
export function monthDayInLagos(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SEASONAL_TIME_ZONE,
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";

  return `${month}-${day}`;
}

/** Inclusive window check that also works across New Year (e.g. 12-01 to 01-05). */
export function isInWindow(today: string, start: string, end: string): boolean {
  if (start <= end) {
    return today >= start && today <= end;
  }

  return today >= start || today <= end;
}

export type SeasonalState = {
  active: boolean;
  reason: "forced_on" | "forced_off" | "in_window" | "outside_window";
};

export function resolveSeasonalState(
  settings: SeasonalSettings,
  now: Date = new Date()
): SeasonalState {
  if (settings.mode === "on") return { active: true, reason: "forced_on" };
  if (settings.mode === "off") return { active: false, reason: "forced_off" };

  const inWindow = isInWindow(
    monthDayInLagos(now),
    settings.start_date,
    settings.end_date
  );

  return {
    active: inWindow,
    reason: inWindow ? "in_window" : "outside_window",
  };
}
