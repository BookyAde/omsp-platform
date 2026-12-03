export const FORM_THEMES = [
  {
    id: "classic",
    label: "Classic",
    blurb: "The OMSP look: deep ocean with warm sand accents.",
    swatch: ["#020f1e", "#062241", "#e8c48a"],
    animated: false,
  },
  {
    id: "paper",
    label: "Paper",
    blurb: "Clean and light. Easy to read, good for formal applications.",
    swatch: ["#f3efe6", "#ffffff", "#0b2540"],
    animated: false,
  },
  {
    id: "midnight",
    label: "Midnight",
    blurb: "Near black with a crisp teal accent. Modern and focused.",
    swatch: ["#06070b", "#0d0f16", "#5eead4"],
    animated: false,
  },
  {
    id: "deepsea",
    label: "Deep Sea",
    blurb: "Animated ocean waves behind frosted glass cards.",
    swatch: ["#031a33", "#06518a", "#8fe3f5"],
    animated: true,
  },
  {
    id: "aurora",
    label: "Aurora",
    blurb: "Slowly drifting colour glows. Bold, for events and launches.",
    swatch: ["#05060f", "#4c1d95", "#a78bfa"],
    animated: true,
  },
] as const;

export type FormThemeId = (typeof FORM_THEMES)[number]["id"];

export const DEFAULT_FORM_THEME: FormThemeId = "classic";

export function normaliseTheme(value: unknown): FormThemeId {
  return FORM_THEMES.some((t) => t.id === value)
    ? (value as FormThemeId)
    : DEFAULT_FORM_THEME;
}
