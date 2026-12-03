"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Sparkles, AlertTriangle, CheckCircle2, MessageSquareQuote, RotateCw } from "lucide-react";

export interface AIReview {
  id?: string;
  created_at?: string | null;
  summary?: string;
  score?: number;
  recommendation?: "approve" | "consider" | "reject" | null;
  recommendation_reason?: string | null;
  confidence?: "low" | "medium" | "high" | null;
  criteria?: { name: string; score: number; comment?: string }[] | null;
  strengths?: string[] | null;
  improvements?: string[] | null;
  flags?: string[] | null;
  follow_ups?: string[] | null;
  suggested_note?: string | null;
  location_analysis?: string | null;
  fields_summary?: string | null;
  rejection_risk?: string | null;
  files_analysed?: { label: string; status: string }[] | null;
  model?: string | null;
}

export const REC_STYLE: Record<string, { label: string; chip: string; ring: string }> = {
  approve: { label: "Recommend approve", chip: "bg-green-500/15 text-green-300 border-green-500/30", ring: "#4ade80" },
  consider: { label: "Needs a closer look", chip: "bg-amber-500/15 text-amber-300 border-amber-500/30", ring: "#fbbf24" },
  reject: { label: "Recommend reject", chip: "bg-red-500/15 text-red-300 border-red-500/30", ring: "#f87171" },
};

export function recommendationOf(r: AIReview | null | undefined) {
  if (!r) return null;
  if (r.recommendation) return r.recommendation;
  // Older reviews only have a risk level.
  if (r.rejection_risk === "low") return "approve";
  if (r.rejection_risk === "high") return "reject";
  return r.rejection_risk ? "consider" : null;
}

export function ScoreRing({ score, color, size = 64 }: { score: number; color: string; size?: number }) {
  const radius = size / 2 - 5;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.min(10, Math.max(0, score)) / 10) * circumference;

  return (
    <span className="relative inline-flex flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={5} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-sm font-bold text-white">
        {Number.isInteger(score) ? score : score.toFixed(1)}
      </span>
    </span>
  );
}

function ago(iso?: string | null) {
  if (!iso) return "";
  const diff = Date.now() - Date.parse(iso);
  if (Number.isNaN(diff)) return "";
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

interface Props {
  submissionId: string;
  /** Called after a new review is saved, so lists can refresh. */
  onChanged?: () => void;
  /** Use the AI's suggested note when approving or rejecting. */
  onDecide?: (action: "approved" | "rejected", note: string) => void;
  canDecide: boolean;
}

export default function ReviewPanel({ submissionId, onChanged, onDecide, canDecide }: Props) {
  const [reviews, setReviews] = useState<AIReview[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/ai/review?submissionId=${submissionId}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load reviews.");
      setReviews(data.reviews ?? []);
      setIndex(0);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    setLoading(true);
    setError("");
    load();
  }, [load]);

  async function run() {
    setRunning(true);
    setError("");

    try {
      const res = await fetch("/api/ai/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "The review failed.");

      setReviews((prev) => [data.review, ...prev]);
      setIndex(0);
      onChanged?.();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRunning(false);
    }
  }

  const review = reviews[index];
  const previous = reviews[index + 1];
  const rec = recommendationOf(review);
  const style = rec ? REC_STYLE[rec] : null;
  const score = Number(review?.score ?? 0);

  return (
    <section className="rounded-2xl border border-ocean-700 bg-ocean-900/60 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-ocean-700/70">
        <div className="flex items-center gap-2 text-white font-medium">
          <Sparkles size={16} className="text-teal-400" />
          AI review
          {reviews.length > 0 && (
            <span className="text-xs text-slate-500 font-normal">{reviews.length} saved</span>
          )}
        </div>

        <button
          type="button"
          onClick={run}
          disabled={running || loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-teal-500/15 text-teal-200 border border-teal-500/30 hover:bg-teal-500/25 disabled:opacity-50"
        >
          {running ? <Loader2 size={15} className="animate-spin" /> : reviews.length ? <RotateCw size={15} /> : <Sparkles size={15} />}
          {running ? "Reviewing..." : reviews.length ? "Run again" : "Review with AI"}
        </button>
      </div>

      <div className="p-5 space-y-5">
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
        )}

        {loading && (
          <p className="text-sm text-slate-500 flex items-center gap-2">
            <Loader2 size={14} className="animate-spin" /> Loading saved reviews...
          </p>
        )}

        {!loading && !review && !running && (
          <p className="text-sm text-slate-400 leading-relaxed">
            No review yet. The AI reads every answer, and any attached PDF or image, then scores the
            application, explains its recommendation and suggests follow-up questions. A person always decides.
          </p>
        )}

        {reviews.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {reviews.map((r, i) => (
              <button
                key={r.id ?? i}
                type="button"
                onClick={() => setIndex(i)}
                className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                  i === index
                    ? "border-teal-400 bg-teal-500/10 text-white"
                    : "border-ocean-700 text-slate-400 hover:text-white"
                }`}
              >
                {i === 0 ? "Latest" : `Review ${reviews.length - i}`} · {Number(r.score ?? 0)}/10
                {r.created_at ? ` · ${ago(r.created_at)}` : ""}
              </button>
            ))}
          </div>
        )}

        {review && (
          <>
            <div className="flex items-center gap-4">
              <ScoreRing score={score} color={style?.ring ?? "#2dd4bf"} />
              <div className="min-w-0 space-y-1.5">
                {style && (
                  <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium border ${style.chip}`}>
                    {style.label}
                  </span>
                )}
                <p className="text-xs text-slate-500">
                  {review.confidence ? `${review.confidence} confidence` : ""}
                  {review.confidence && review.created_at ? " · " : ""}
                  {ago(review.created_at)}
                  {previous && Number(previous.score) !== score && (
                    <span className="ml-2 text-slate-400">
                      was {Number(previous.score)} → now {score}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {review.summary && <p className="text-sm text-slate-200 leading-relaxed">{review.summary}</p>}

            {review.recommendation_reason && (
              <p className="text-sm text-slate-400 leading-relaxed border-l-2 border-ocean-600 pl-3">
                {review.recommendation_reason}
              </p>
            )}

            {review.criteria && review.criteria.length > 0 && (
              <div className="space-y-2.5">
                {review.criteria.map((c) => (
                  <div key={c.name}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">{c.name}</span>
                      <span className="font-mono text-slate-400">{c.score}/10</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${c.score * 10}%`, background: style?.ring ?? "#2dd4bf" }}
                      />
                    </div>
                    {c.comment && <p className="text-xs text-slate-500 mt-1">{c.comment}</p>}
                  </div>
                ))}
              </div>
            )}

            <ListBlock title="Strengths" items={review.strengths} tone="text-emerald-400" icon={<CheckCircle2 size={14} />} />
            <ListBlock title="Needs attention" items={review.improvements} tone="text-amber-400" />
            <ListBlock title="Flags" items={review.flags} tone="text-red-400" icon={<AlertTriangle size={14} />} />
            <ListBlock title="Questions you could ask" items={review.follow_ups} tone="text-sky-300" icon={<MessageSquareQuote size={14} />} />

            {(review.location_analysis || review.fields_summary) && (
              <div className="grid gap-3 text-sm">
                {review.location_analysis && (
                  <p className="text-slate-400">
                    <span className="text-slate-300">Location: </span>
                    {review.location_analysis}
                  </p>
                )}
                {review.fields_summary && (
                  <p className="text-slate-400">
                    <span className="text-slate-300">Topics: </span>
                    {review.fields_summary}
                  </p>
                )}
              </div>
            )}

            {review.files_analysed && review.files_analysed.length > 0 && (
              <p className="text-xs text-slate-500">
                Files:{" "}
                {review.files_analysed.map((f) => `${f.label} (${f.status})`).join(", ")}
              </p>
            )}

            {review.suggested_note && (
              <div className="rounded-xl border border-ocean-700 bg-ocean-950/60 p-4 space-y-3">
                <p className="text-xs font-mono uppercase tracking-wider text-slate-500">Suggested note to the applicant</p>
                <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">{review.suggested_note}</p>
                {canDecide && onDecide && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onDecide("approved", review.suggested_note ?? "")}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium bg-green-500/15 text-green-300 border border-green-500/30 hover:bg-green-500/25"
                    >
                      Approve with this note
                    </button>
                    <button
                      type="button"
                      onClick={() => onDecide("rejected", review.suggested_note ?? "")}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25"
                    >
                      Reject with this note
                    </button>
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-600">
              AI can be wrong. Treat this as a second opinion and read the answers yourself.
              {review.model ? ` Model: ${review.model}.` : ""}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function ListBlock({
  title,
  items,
  tone,
  icon,
}: {
  title: string;
  items?: string[] | null;
  tone: string;
  icon?: React.ReactNode;
}) {
  if (!items || items.length === 0) return null;

  return (
    <div>
      <p className={`flex items-center gap-1.5 text-xs font-medium mb-1.5 ${tone}`}>
        {icon}
        {title}
      </p>
      <ul className="space-y-1 text-sm text-slate-300 list-disc list-inside marker:text-slate-600">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
