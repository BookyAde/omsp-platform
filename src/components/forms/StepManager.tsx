"use client";

import { useState } from "react";
import type { FormStep } from "@/types";

interface Props {
  steps: FormStep[];
  counts: Record<string, number>;
  onRename: (oldName: string, newName: string) => void;
  onDescribe: (name: string, description: string) => void;
  onMove: (name: string, direction: "up" | "down") => void;
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
}

export default function StepManager({
  steps,
  counts,
  onRename,
  onDescribe,
  onMove,
  onAdd,
  onRemove,
}: Props) {
  const [newName, setNewName] = useState("");

  function add() {
    const name = newName.trim();
    if (!name || steps.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
    onAdd(name);
    setNewName("");
  }

  const small =
    "px-2 py-1 rounded text-xs text-slate-400 hover:text-white disabled:opacity-20";

  return (
    <div className="glass-card p-5 space-y-4">
      <div>
        <h3 className="font-display font-bold text-white">Steps</h3>
        <p className="text-slate-500 text-xs mt-1">
          Each step is one screen. Name it, add a short note, and set the order. Move a question
          into a step from the question itself.
        </p>
      </div>

      <ul className="space-y-3">
        {steps.map((step, i) => (
          <li key={step.name} className="rounded-xl border border-ocean-700/60 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-teal-400 w-5">{i + 1}</span>
              <input
                defaultValue={step.name}
                key={step.name}
                onBlur={(e) => {
                  const next = e.target.value.trim();
                  if (next && next !== step.name) onRename(step.name, next);
                  else e.target.value = step.name;
                }}
                className="form-input text-sm py-1.5 flex-1"
                aria-label="Step name"
              />
              <span className="text-xs text-slate-500 flex-shrink-0">
                {counts[step.name] ?? 0} item{(counts[step.name] ?? 0) === 1 ? "" : "s"}
              </span>
              <button type="button" className={small} disabled={i === 0} onClick={() => onMove(step.name, "up")}>
                Up
              </button>
              <button
                type="button"
                className={small}
                disabled={i === steps.length - 1}
                onClick={() => onMove(step.name, "down")}
              >
                Down
              </button>
              <button
                type="button"
                className="px-2 py-1 rounded text-xs text-slate-500 hover:text-red-400 disabled:opacity-20"
                disabled={steps.length <= 1}
                onClick={() => onRemove(step.name)}
              >
                Remove
              </button>
            </div>
            <input
              value={step.description}
              onChange={(e) => onDescribe(step.name, e.target.value)}
              placeholder="Short note shown under the step title (optional)"
              className="form-input text-sm py-1.5"
              aria-label="Step description"
            />
          </li>
        ))}
      </ul>

      <div className="flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="New step name"
          className="form-input text-sm py-2 flex-1"
        />
        <button type="button" onClick={add} className="btn-ghost text-sm px-4 py-2">
          Add step
        </button>
      </div>
    </div>
  );
}
