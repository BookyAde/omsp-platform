/**
 * lib/seasonal.ts
 *
 * Seasonal theme settings and the logic that decides which theme, if any,
 * is showing. Pure functions, safe to import from server and client code.
 *
 * Two themes ship today: Christmas, then New Year taking over after it.
 */

export type SeasonalThemeId = "christmas" | "new_year";
export type SeasonalMode = "off" | "auto" | "on";
export type SeasonalIntensity = "subtle" | "festive";

export type ThemeWindow = {
  /** Month and day as "MM-DD", inclusive. */
  start_date: string;
  /** Month and day as "MM-DD", inclusive. May fall in the next year. */
  end_date: string;
  greeting: string;
};

export type SeasonalSettings = {
  mode: SeasonalMode;
  /** Which theme shows when mode is "on". */
  forced_theme: SeasonalThemeId;
  intensity: SeasonalIntensity;
  themes: Record<SeasonalThemeId, ThemeWindow>;
};

export const SEASONAL_SETTINGS_KEY = "seasonal_theme";
export const SEASONAL_TIME_ZONE = "Africa/Lagos";

/** Order matters: if two windows overlap, the earlier one in this list wins. */
export const THEME_ORDER: SeasonalThemeId[] = ["christmas", "new_year"];

export const THEME_LABELS: Record<SeasonalThemeId, string> = {
  christmas: "Christmas",
  new_year: "New Year",
};

export const DEFAULT_SEASONAL_SETTINGS: SeasonalSettings = {
  mode: "auto",
  forced_theme: "christmas",
  intensity: "festive",
  themes: {
    christmas: {
      start_date: "12-01",
      end_date: "12-30",
      greeting: "Merry Christmas and a joyful new year from all of us at OMSP.",
    },
    new_year: {
      start_date: "12-31",
      end_date: "01-10",
      greeting:
        "Happy New Year from all of us at OMSP. Here is to a year of ocean science and community.",
    },
  },
};

const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isMonthDay(value: unknown): value is string {
  return typeof value === "string" && MONTH_DAY.test(value);
}

function normalizeWindow(raw: unknown, fallback: ThemeWindow): ThemeWindow {
  if (!raw || typeof raw !== "object") return { ...fallback };

  const input = raw as Record<string, unknown>;

  return {
    start_date: isMonthDay(input.start_date)
      ? input.start_date
      : fallback.start_date,
    end_date: isMonthDay(input.end_date) ? input.end_date : fallback.end_date,
    greeting:
      typeof input.greeting === "string"
        ? input.greeting.trim().slice(0, 140)
        : fallback.greeting,
  };
}

/**
 * Merge stored JSON with defaults, ignoring anything malformed. Also reads
 * the first version of the settings, which only had a single Christmas
 * window at the top level.
 */
export function normalizeSeasonalSettings(raw: unknown): SeasonalSettings {
  const base = DEFAULT_SEASONAL_SETTINGS;

  if (!raw || typeof raw !== "object") {
    return JSON.parse(JSON.stringify(base)) as SeasonalSettings;
  }

  const input = raw as Record<string, unknown>;
  const stored = (input.themes ?? {}) as Record<string, unknown>;

  // First-version shape: one window and greeting at the top level.
  const legacyChristmas = input.themes
    ? undefined
    : {
        start_date: input.start_date,
        end_date: input.end_date,
        greeting: input.greeting,
      };

  return {
    mode:
      input.mode === "off" || input.mode === "on" || input.mode === "auto"
        ? input.mode
        : base.mode,
    forced_theme:
      input.forced_theme === "new_year" || input.forced_theme === "christmas"
        ? input.forced_theme
        : base.forced_theme,
    intensity:
      input.intensity === "subtle" || input.intensity === "festive"
        ? input.intensity
        : base.intensity,
    themes: {
      christmas: normalizeWindow(
        stored.christmas ?? legacyChristmas,
        base.themes.christmas
      ),
      new_year: normalizeWindow(stored.new_year, base.themes.new_year),
    },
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

/** Inclusive window check that also works across New Year (e.g. 12-31 to 01-10). */
export function isInWindow(today: string, start: string, end: string): boolean {
  if (start <= end) {
    return today >= start && today <= end;
  }

  return today >= start || today <= end;
}

export type SeasonalState = {
  active: boolean;
  theme: SeasonalThemeId | null;
  reason: "forced_on" | "forced_off" | "in_window" | "outside_window";
};

export function resolveSeasonalState(
  settings: SeasonalSettings,
  now: Date = new Date()
): SeasonalState {
  if (settings.mode === "on") {
    return { active: true, theme: settings.forced_theme, reason: "forced_on" };
  }

  if (settings.mode === "off") {
    return { active: false, theme: null, reason: "forced_off" };
  }

  const today = monthDayInLagos(now);

  for (const id of THEME_ORDER) {
    const window = settings.themes[id];

    if (isInWindow(today, window.start_date, window.end_date)) {
      return { active: true, theme: id, reason: "in_window" };
    }
  }

  return { active: false, theme: null, reason: "outside_window" };
}

/** True if two themes' windows share at least one day (used for a warning). */
export function windowsOverlap(a: ThemeWindow, b: ThemeWindow): boolean {
  const days = (w: ThemeWindow) => {
    const out: string[] = [];
    const all = Array.from({ length: 366 }, (_, i) => {
      const d = new Date(Date.UTC(2024, 0, 1 + i));
      return `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
        d.getUTCDate()
      ).padStart(2, "0")}`;
    });

    for (const day of all) {
      if (isInWindow(day, w.start_date, w.end_date)) out.push(day);
    }

    return new Set(out);
  };

  const first = days(a);

  for (const day of days(b)) {
    if (first.has(day)) return true;
  }

  return false;
}
