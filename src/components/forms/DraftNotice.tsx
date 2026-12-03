"use client";

interface Props {
  restoredAt: number | null;
  onKeep: () => void;
  onDiscard: () => void;
}

export default function DraftNotice({ restoredAt, onKeep, onDiscard }: Props) {
  if (!restoredAt) return null;

  const when = new Date(restoredAt).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-500/30 bg-teal-500/10 px-4 py-3 text-sm">
      <p className="text-teal-200">Your unsaved work from {when} was restored.</p>
      <div className="flex gap-4">
        <button type="button" onClick={onKeep} className="text-slate-300 hover:text-white">
          Keep
        </button>
        <button type="button" onClick={onDiscard} className="text-red-400 hover:text-red-300">
          Discard and start over
        </button>
      </div>
    </div>
  );
}
