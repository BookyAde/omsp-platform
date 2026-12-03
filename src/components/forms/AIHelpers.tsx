"use client";

import { useState } from "react";
import { Sparkles, Loader2, Plus } from "lucide-react";
import { FIELD_TYPE_LABELS } from "@/lib/constants";
import type { AIField, AISuggestedField, AITitleSuggestion } from "@/lib/ai-form";

interface Props {
  title: string;
  description: string;
  formMode: string;
  fields: { label: string; field_type: string; step?: string | null; required: boolean }[];
  onPickTitle: (title: string) => void;
  onAddField: (field: AIField) => void;
}

async function call(body: object) {
  const res = await fetch("/api/ai/generate-form", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "The AI could not help just now.");
  return data;
}

export default function AIHelpers({ title, description, formMode, fields, onPickTitle, onAddField }: Props) {
  const [busy, setBusy] = useState<"titles" | "improve" | null>(null);
  const [error, setError] = useState("");
  const [titles, setTitles] = useState<AITitleSuggestion[]>([]);
  const [ideas, setIdeas] = useState<AISuggestedField[]>([]);

  async function run(kind: "titles" | "improve") {
    setBusy(kind);
    setError("");

    try {
      if (kind === "titles") {
        const data = await call({ mode: "titles", title, description });
        setTitles(data.titles);
      } else {
        const data = await call({
          mode: "improve",
          title,
          description,
          form_mode: formMode,
          fields: fields.map((f) => ({
            label: f.label,
            field_type: f.field_type,
            step: f.step || "General",
            required: f.required,
          })),
        });
        setIdeas(data.suggestions);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  const btn =
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-ocean-700 hover:border-teal-500/50 text-xs text-slate-300 hover:text-white transition-colors disabled:opacity-40";

  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-mono uppercase tracking-wider text-slate-500 mr-1">AI help</span>
        <button type="button" className={btn} onClick={() => run("titles")} disabled={busy !== null}>
          {busy === "titles" ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
          Suggest names
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => run("improve")}
          disabled={busy !== null || fields.length === 0}
        >
          {busy === "improve" ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
          Improve this form
        </button>
      </div>

      {error && <p className="text-red-400 text-xs">{error}</p>}

      {titles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {titles.map((t) => (
            <button
              key={t.title}
              type="button"
              onClick={() => {
                onPickTitle(t.title);
                setTitles([]);
              }}
              className="text-sm px-3 py-1.5 rounded-lg bg-ocean-800 hover:bg-teal-500/20 text-slate-200 text-left"
            >
              {t.title}
            </button>
          ))}
        </div>
      )}

      {ideas.length > 0 && (
        <ul className="space-y-2">
          {ideas.map((f, i) => (
            <li key={i} className="flex items-start justify-between gap-3 rounded-lg bg-ocean-800/60 p-3">
              <div className="min-w-0">
                <p className="text-sm text-white">
                  {f.label}{" "}
                  <span className="text-xs text-slate-500">{FIELD_TYPE_LABELS[f.field_type]}</span>
                </p>
                {f.reason && <p className="text-xs text-slate-400 mt-0.5">{f.reason}</p>}
              </div>
              <button
                type="button"
                onClick={() => {
                  onAddField(f);
                  setIdeas((prev) => prev.filter((_, j) => j !== i));
                }}
                className="flex-shrink-0 inline-flex items-center gap-1 text-xs text-teal-400 hover:text-teal-300"
              >
                <Plus size={14} /> Add
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
