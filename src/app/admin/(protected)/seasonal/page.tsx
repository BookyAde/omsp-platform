"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SEASONAL_SETTINGS,
  resolveSeasonalState,
  type SeasonalIntensity,
  type SeasonalMode,
  type SeasonalSettings,
} from "@/lib/seasonal";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const selectClass =
  "mt-2 w-full rounded-xl border border-ocean-700 bg-ocean-950/70 px-4 py-2.5 text-sm text-white outline-none focus:border-teal-400/70";

const MODES: { value: SeasonalMode; title: string; text: string }[] = [
  {
    value: "auto",
    title: "Auto",
    text: "Turns on and off by itself between the dates below (Lagos time).",
  },
  {
    value: "on",
    title: "On",
    text: "Always on until you change it.",
  },
  {
    value: "off",
    title: "Off",
    text: "Always off, whatever the date.",
  },
];

const INTENSITIES: { value: SeasonalIntensity; title: string; text: string }[] =
  [
    {
      value: "subtle",
      title: "Subtle",
      text: "Warm gold glow, string lights and the greeting.",
    },
    {
      value: "festive",
      title: "Festive",
      text: "Everything in Subtle, plus gentle falling snow.",
    },
  ];

function splitMonthDay(value: string) {
  const [month, day] = value.split("-").map(Number);
  return { month, day };
}

function joinMonthDay(month: number, day: number) {
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function DateSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const { month, day } = splitMonthDay(value);

  return (
    <div>
      <p className="text-sm font-medium text-slate-300">{label}</p>

      <div className="grid grid-cols-2 gap-3">
        <select
          aria-label={`${label} month`}
          className={selectClass}
          value={month}
          onChange={(e) => onChange(joinMonthDay(Number(e.target.value), day))}
        >
          {MONTHS.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </select>

        <select
          aria-label={`${label} day`}
          className={selectClass}
          value={day}
          onChange={(e) => onChange(joinMonthDay(month, Number(e.target.value)))}
        >
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default function AdminSeasonalPage() {
  const [settings, setSettings] = useState<SeasonalSettings>(
    DEFAULT_SEASONAL_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/site-settings/seasonal");
        if (res.ok) setSettings(await res.json());
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const state = useMemo(() => resolveSeasonalState(settings), [settings]);

  const statusText = {
    forced_on: "On, because you set it to On.",
    forced_off: "Off, because you set it to Off.",
    in_window: "On, because today falls inside your Auto dates.",
    outside_window: "Off, because today is outside your Auto dates.",
  }[state.reason];

  function update<K extends keyof SeasonalSettings>(
    key: K,
    value: SeasonalSettings[K]
  ) {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setNotice("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/api/site-settings/seasonal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: settings.mode,
          start_date: settings.start_date,
          end_date: settings.end_date,
          intensity: settings.intensity,
          greeting: settings.greeting,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || data?.message || "Could not save.");
        return;
      }

      setSettings(data);
      setNotice("Saved. The public site picks it up within a few minutes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-gradient-to-r from-ocean-800 to-ocean-800/50 border border-ocean-700/50 px-7 py-6">
        <h2 className="font-display text-xl font-bold text-white">
          Seasonal Theme
        </h2>

        <p className="text-slate-400 text-sm mt-1">
          Add the Christmas glow to the public website. Let it run on its own
          between two dates, or switch it on and off yourself.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading...</p>
      ) : (
        <form onSubmit={save} className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-6">
            <section className="rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-white">
                Mode
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {MODES.map((mode) => (
                  <label
                    key={mode.value}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      settings.mode === mode.value
                        ? "border-teal-400/60 bg-teal-400/10"
                        : "border-ocean-700 hover:border-ocean-600"
                    }`}
                  >
                    <input
                      type="radio"
                      name="mode"
                      className="sr-only"
                      checked={settings.mode === mode.value}
                      onChange={() => update("mode", mode.value)}
                    />
                    <span className="block text-sm font-semibold text-white">
                      {mode.title}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-slate-400">
                      {mode.text}
                    </span>
                  </label>
                ))}
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-5 ${
                  settings.mode === "auto" ? "" : "opacity-50"
                }`}
              >
                <DateSelect
                  label="Starts"
                  value={settings.start_date}
                  onChange={(v) => update("start_date", v)}
                />
                <DateSelect
                  label="Ends (inclusive)"
                  value={settings.end_date}
                  onChange={(v) => update("end_date", v)}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-white">
                Look
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {INTENSITIES.map((level) => (
                  <label
                    key={level.value}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      settings.intensity === level.value
                        ? "border-teal-400/60 bg-teal-400/10"
                        : "border-ocean-700 hover:border-ocean-600"
                    }`}
                  >
                    <input
                      type="radio"
                      name="intensity"
                      className="sr-only"
                      checked={settings.intensity === level.value}
                      onChange={() => update("intensity", level.value)}
                    />
                    <span className="block text-sm font-semibold text-white">
                      {level.title}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-slate-400">
                      {level.text}
                    </span>
                  </label>
                ))}
              </div>

              <div>
                <label
                  htmlFor="greeting"
                  className="block text-sm font-medium text-slate-300"
                >
                  Greeting message
                </label>

                <input
                  id="greeting"
                  className="mt-2 w-full rounded-xl border border-ocean-700 bg-ocean-950/70 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-400/70"
                  value={settings.greeting}
                  maxLength={140}
                  onChange={(e) => update("greeting", e.target.value)}
                  placeholder="Leave empty to hide the greeting"
                />
              </div>
            </section>
          </div>

          <aside className="space-y-4 self-start">
            <div className="rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-6">
              <p className="text-xs font-mono uppercase tracking-wider text-slate-500">
                Right now
              </p>

              <p
                className={`mt-2 text-sm font-semibold ${
                  state.active ? "text-yellow-300" : "text-slate-300"
                }`}
              >
                {statusText}
              </p>
            </div>

            {(error || notice) && (
              <div
                role="status"
                className={`rounded-xl border px-4 py-3 text-sm ${
                  error
                    ? "border-red-400/30 bg-red-400/10 text-red-300"
                    : "border-teal-400/30 bg-teal-400/10 text-teal-300"
                }`}
              >
                {error || notice}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="btn-primary w-full justify-center py-3 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save settings"}
            </button>

            <p className="text-xs leading-5 text-slate-500">
              The theme only appears on public pages. The admin area is never
              changed, and visitors with reduced motion turned on see no
              animation.
            </p>
          </aside>
        </form>
      )}
    </div>
  );
}
