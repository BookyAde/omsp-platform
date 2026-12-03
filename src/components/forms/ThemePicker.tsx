"use client";

import { FORM_THEMES, type FormThemeId } from "@/lib/form-themes";

interface Props {
  value: FormThemeId;
  onChange: (theme: FormThemeId) => void;
  compact?: boolean;
}

export default function ThemePicker({ value, onChange, compact = false }: Props) {
  return (
    <div className={`grid gap-3 ${compact ? "grid-cols-5" : "grid-cols-2 sm:grid-cols-3"}`}>
      {FORM_THEMES.map((theme) => {
        const active = theme.id === value;
        const [bg, surface, accent] = theme.swatch;

        return (
          <button
            key={theme.id}
            type="button"
            onClick={() => onChange(theme.id)}
            aria-pressed={active}
            title={theme.blurb}
            className={`text-left rounded-xl border p-2 transition-colors ${
              active ? "border-teal-400 bg-teal-500/10" : "border-ocean-700/60 hover:border-ocean-500"
            }`}
          >
            <span
              className="block h-14 rounded-lg relative overflow-hidden"
              style={{ background: `linear-gradient(135deg, ${bg}, ${surface})` }}
            >
              <span
                className="absolute left-2 right-8 top-2 h-2 rounded"
                style={{ background: accent, opacity: 0.9 }}
              />
              <span
                className="absolute left-2 right-2 bottom-2 h-4 rounded"
                style={{ background: "rgba(255,255,255,0.16)" }}
              />
            </span>
            <span className={`block mt-2 text-xs font-medium ${active ? "text-white" : "text-slate-300"}`}>
              {theme.label}
              {theme.animated && <span className="ml-1.5 text-[10px] text-teal-300">animated</span>}
            </span>
            {!compact && <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">{theme.blurb}</span>}
          </button>
        );
      })}
    </div>
  );
}
