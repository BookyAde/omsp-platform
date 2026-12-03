"use client";

import { useState } from "react";
import { X, Sparkles, Loader2, Check } from "lucide-react";
import { FIELD_TYPE_LABELS } from "@/lib/constants";
import type { AIBlueprint } from "@/lib/ai-form";

interface AIFormAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (blueprint: AIBlueprint) => void;
}

const IDEAS = [
  "Membership application for marine science students",
  "Registration for a two-day coastal ecology workshop",
  "Mentorship programme sign-up for early-career professionals",
];

function stepsOf(b: AIBlueprint) {
  const out: string[] = [];
  for (const f of b.fields) if (!out.includes(f.step)) out.push(f.step);
  return out;
}

export default function AIFormAssistant({ isOpen, onClose, onApply }: AIFormAssistantProps) {
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [variants, setVariants] = useState<AIBlueprint[]>([]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [layout, setLayout] = useState<"ai" | "single_page" | "multi_step">("ai");

  if (!isOpen) return null;

  const picked = variants.find((v) => v.id === pickedId) ?? null;
  const modeOf = (v: AIBlueprint) => (layout === "ai" ? v.form_mode : layout);

  async function generate() {
    setLoading(true);
    setError("");
    setVariants([]);
    setPickedId(null);

    try {
      const res = await fetch("/api/ai/generate-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "variants", description: description.trim() }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not generate options.");

      setVariants(data.variants);
      setPickedId(data.variants[Math.min(1, data.variants.length - 1)]?.id ?? null);
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function close() {
    if (loading) return;
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 sm:px-4">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-ocean-950 border border-ocean-700 sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="border-b border-ocean-700 px-5 py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <Sparkles className="text-teal-400" size={22} />
            <div>
              <h2 className="text-lg font-semibold">AI Form Studio</h2>
              <p className="text-xs text-slate-400">
                {variants.length ? "Pick a version to start from" : "Describe the form and choose from three versions"}
              </p>
            </div>
          </div>
          <button onClick={close} className="text-slate-400 hover:text-white" aria-label="Close">
            <X size={22} />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <div>
            <label className="form-label mb-2 block">What is this form for?</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Who fills it in, what you need from them, and any deadline."
              className="form-input min-h-[96px] resize-y"
              disabled={loading}
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setDescription(idea)}
                  disabled={loading}
                  className="text-xs px-2.5 py-1 rounded-full border border-ocean-700 text-slate-400 hover:text-white hover:border-teal-500/50 transition-colors"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="form-label mb-2 block">Layout</label>
            <div className="flex flex-wrap gap-2">
              {([
                ["ai", "Let AI suggest"],
                ["single_page", "Single page"],
                ["multi_step", "Multi step"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setLayout(value)}
                  className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${
                    layout === value
                      ? "border-teal-500 bg-teal-500/10 text-white"
                      : "border-ocean-700 text-slate-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Any version can be a single page or multi step, whatever its length. You can change it later in Settings.
            </p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm">
              {error}
            </div>
          )}

          {variants.length > 0 && (
            <div className="space-y-3">
              {variants.map((v) => {
                const steps = stepsOf(v);
                const active = v.id === pickedId;

                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setPickedId(v.id)}
                    className={`w-full text-left rounded-xl border p-4 transition-colors ${
                      active
                        ? "border-teal-500 bg-teal-500/5"
                        : "border-ocean-700 hover:border-ocean-500"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono uppercase tracking-wider text-teal-400">
                          {v.label} · {v.fields.filter((f) => f.field_type !== "header").length} questions
                          {modeOf(v) === "multi_step" ? ` · ${steps.length} steps` : ""}
                        </p>
                        <p className="text-white font-semibold mt-1">{v.title}</p>
                        <p className="text-slate-400 text-sm mt-1">{v.summary}</p>
                      </div>
                      {active && <Check size={18} className="text-teal-400 flex-shrink-0 mt-1" />}
                    </div>

                    {active && (
                      <div className="mt-4 pt-4 border-t border-ocean-700 space-y-3">
                        {v.description && (
                          <div>
                            <p className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-1">
                              Introduction shown on the form
                            </p>
                            <p className="text-sm text-slate-300 leading-relaxed">{v.description}</p>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {[
                            modeOf(v) === "multi_step" ? "Multi step" : "Single page",
                            v.visibility === "private" ? "Private" : "Public",
                            v.requires_review ? "Needs review" : "Auto accept",
                            v.generate_qr ? "QR code" : null,
                            v.deadline ? `Closes ${v.deadline.slice(0, 10)}` : null,
                          ]
                            .filter(Boolean)
                            .map((tag) => (
                              <span key={tag as string} className="px-2 py-0.5 rounded bg-ocean-800 text-slate-300">
                                {tag}
                              </span>
                            ))}
                        </div>

                        {steps.map((step) => (
                          <div key={step}>
                            {modeOf(v) === "multi_step" && (
                              <p className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-1">
                                {step}
                              </p>
                            )}
                            <ul className="text-sm text-slate-300 space-y-0.5">
                              {v.fields
                                .filter((f) => f.step === step)
                                .map((f, i) =>
                                  f.field_type === "header" ? (
                                    <li key={i} className="border-l-2 border-teal-500/60 pl-2 my-1">
                                      <span className="text-white">{f.label}</span>
                                      {f.help_text && (
                                        <span className="block text-xs text-slate-500">{f.help_text}</span>
                                      )}
                                    </li>
                                  ) : (
                                  <li key={i} className="flex gap-2">
                                    <span className="text-slate-600 w-16 flex-shrink-0 text-xs pt-0.5">
                                      {FIELD_TYPE_LABELS[f.field_type] ?? f.field_type}
                                    </span>
                                    <span>
                                      {f.label}
                                      {f.required && <span className="text-red-400"> *</span>}
                                    </span>
                                  </li>
                                  )
                                )}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-ocean-700 px-5 py-4 flex justify-between gap-3 flex-shrink-0">
          <button onClick={close} disabled={loading} className="btn-ghost px-5 py-2.5">
            Cancel
          </button>

          <div className="flex gap-2">
            {variants.length > 0 && (
              <button onClick={generate} disabled={loading} className="btn-ghost px-5 py-2.5">
                {loading ? "Working..." : "Try again"}
              </button>
            )}

            {picked ? (
              <button
                onClick={() => {
                  onApply({ ...picked, form_mode: modeOf(picked) });
                  onClose();
                }}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-medium"
              >
                <Check size={16} /> Use this version
              </button>
            ) : (
              <button
                onClick={generate}
                disabled={loading || description.trim().length < 15}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-white font-medium"
              >
                {loading ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
                {loading ? "Designing 3 versions..." : "Show me 3 options"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
