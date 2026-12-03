"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase";
import { formatDateTime, objectsToCSV, downloadCSV } from "@/lib/utils";
import type { Form } from "@/types";
import ReviewPanel, { ScoreRing, REC_STYLE, recommendationOf, type AIReview } from "@/components/submissions/ReviewPanel";
import { Search, Download, X, CheckCircle, XCircle, Sparkles, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useAdminKit } from "@/components/admin/AdminKit";

interface SubmissionValue {
  id: string;
  value: string;
  field: {
    id: string;
    label: string;
    field_type: string;
    field_order: number;
    is_active: boolean;
  } | null;
}

interface Submission {
  id: string;
  submitted_at: string;
  ip_address: string | null;
  status: "pending" | "approved" | "rejected";
  form: {
    id: string;
    title: string;
    slug: string;
    requires_review: boolean;
  } | null;
  values: SubmissionValue[];
  ai_review?: AIReview | null;
  ai_count?: number;
}

interface SubmissionsClientProps {
  forms: Form[];
  submissions: Submission[];
  selectedFormId?: string;
}

type ReviewAction = "approved" | "rejected";
type AiFilter = "all" | "approve" | "consider" | "reject" | "none";

function isFileValue(val: SubmissionValue) {
  return val.field?.field_type === "file" && Boolean(val.value);
}

function submitterName(sub: Submission) {
  const named =
    sub.values.find((v) => /^(full\s*)?name$/i.test(v.field?.label.trim() ?? "")) ??
    sub.values.find((v) => /full\s*name/i.test(v.field?.label ?? "")) ??
    sub.values.find((v) => /name/i.test(v.field?.label ?? ""));

  return named?.value?.trim() || "Anonymous applicant";
}

function submitterEmail(sub: Submission) {
  return (
    sub.values.find((v) => v.field?.field_type === "email")?.value ||
    sub.values.find((v) => /email/i.test(v.field?.label ?? ""))?.value ||
    ""
  );
}

const STATUS_CHIP: Record<string, string> = {
  approved: "bg-green-500/15 text-green-300 border-green-500/30",
  rejected: "bg-red-500/15 text-red-300 border-red-500/30",
  pending: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
};

export default function SubmissionsClient({
  forms,
  submissions,
  selectedFormId,
}: SubmissionsClientProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [aiFilter, setAiFilter] = useState<AiFilter>("all");
  const [sort, setSort] = useState<"newest" | "score">("newest");
  const [openId, setOpenId] = useState<string | null>(null);
  const [tab, setTab] = useState<"answers" | "ai">("answers");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState<{ done: number; total: number; failed: number } | null>(null);

  const selectedSubmission = submissions.find((s) => s.id === openId) ?? null;

  const [reviewModal, setReviewModal] = useState<{
    submission: Submission;
    action: ReviewAction;
  } | null>(null);

  const [reviewNote, setReviewNote] = useState("");

  const [resultModal, setResultModal] = useState<{
    visible: boolean;
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (resultModal?.visible) {
      const timer = setTimeout(() => {
        setResultModal((prev) => (prev ? { ...prev, visible: false } : null));
        setTimeout(() => setResultModal(null), 300);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [resultModal]);

  const showResultModal = (message: string, type: "success" | "error") => {
    setResultModal({ visible: true, type, message });
  };

  function openReviewModal(submission: Submission, action: ReviewAction, note = "") {
    setReviewModal({ submission, action });
    setReviewNote(note);
  }

  function closeReviewModal() {
    if (updatingId) return;
    setReviewModal(null);
    setReviewNote("");
  }

  async function submitReview() {
    if (!reviewModal) return;

    const { submission, action } = reviewModal;

    try {
      setUpdatingId(submission.id);

      const res = await fetch(`/api/submissions/${submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: action,
          review_note: reviewNote,
        }),
      });

      if (!res.ok) throw new Error("Failed to update status");

      const actionText = action === "approved" ? "Approved" : "Rejected";
      showResultModal(`Submission ${actionText} successfully!`, action === "approved" ? "success" : "error");

      closeReviewModal();
      router.refresh();
    } catch (err) {
      showResultModal("Failed to update submission status.", "error");
    } finally {
      setUpdatingId(null);
    }
  }

  function handleFormFilter(formId: string) {
    const params = formId ? `?form_id=${formId}` : "";
    router.push(`/admin/submissions${params}`);
  }

  const stats = useMemo(() => {
    const scored = submissions.filter((s) => s.ai_review?.score != null);
    const avg = scored.length
      ? scored.reduce((sum, s) => sum + Number(s.ai_review!.score), 0) / scored.length
      : null;

    return {
      total: submissions.length,
      pending: submissions.filter((s) => s.status === "pending").length,
      approved: submissions.filter((s) => s.status === "approved").length,
      rejected: submissions.filter((s) => s.status === "rejected").length,
      unreviewed: submissions.filter((s) => !s.ai_review).length,
      avg,
    };
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = submissions.filter((sub) => {
      const haystack = [sub.form?.title ?? "", ...sub.values.map((v) => v.value)].join(" ").toLowerCase();
      const rec = recommendationOf(sub.ai_review);

      return (
        (q === "" || haystack.includes(q)) &&
        (statusFilter === "all" || sub.status === statusFilter) &&
        (aiFilter === "all" || (aiFilter === "none" ? !sub.ai_review : rec === aiFilter))
      );
    });

    if (sort === "score") {
      list.sort((a, b) => Number(b.ai_review?.score ?? -1) - Number(a.ai_review?.score ?? -1));
    }

    return list;
  }, [submissions, search, statusFilter, aiFilter, sort]);

  function exportCSV() {
    if (filtered.length === 0) return;

    const allLabels = new Set<string>();
    filtered.forEach((sub) =>
      sub.values.forEach((v) => {
        if (v.field) allLabels.add(v.field.label);
      })
    );

    const labelList = Array.from(allLabels);

    const rows = filtered.map((sub) => {
      const row: Record<string, string> = {
        "Submission ID": sub.id,
        Form: sub.form?.title ?? "",
        Status: sub.status ?? "pending",
        "Requires Review": String(Boolean(sub.form?.requires_review)),
        "Submitted At": formatDateTime(sub.submitted_at),
        "AI Score": sub.ai_review?.score != null ? String(sub.ai_review.score) : "",
        "AI Recommendation": recommendationOf(sub.ai_review) ?? "",
      };

      for (const label of labelList) {
        const match = sub.values.find((v) => v.field?.label === label);
        row[label] = match?.value ?? "";
      }
      return row;
    });

    downloadCSV(objectsToCSV(rows), `omsp-submissions-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  // ─── Selection and bulk AI review ────────────────────────────

  function togglePick(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function pickUnreviewed() {
    setPicked(new Set(filtered.filter((s) => !s.ai_review).map((s) => s.id)));
  }

  async function reviewPicked() {
    const ids = Array.from(picked);
    if (ids.length === 0 || bulk) return;

    setBulk({ done: 0, total: ids.length, failed: 0 });

    let next = 0;
    let done = 0;
    let failed = 0;

    async function worker() {
      while (next < ids.length) {
        const id = ids[next++];

        try {
          const res = await fetch("/api/ai/review", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ submissionId: id }),
          });
          if (!res.ok) failed++;
        } catch {
          failed++;
        }

        done++;
        setBulk({ done, total: ids.length, failed });
      }
    }

    await Promise.all([worker(), worker()]);

    setPicked(new Set());
    router.refresh();
    showResultModal(
      failed ? `Reviewed ${ids.length - failed} of ${ids.length}. ${failed} failed, try them again.` : `Reviewed ${ids.length} submission${ids.length === 1 ? "" : "s"}.`,
      failed ? "error" : "success"
    );
    setBulk(null);
  }

  const chip = "px-3 py-1.5 rounded-lg text-xs border transition-colors";

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total", value: stats.total },
          { label: "Pending", value: stats.pending, tone: "text-yellow-300" },
          { label: "Approved", value: stats.approved, tone: "text-green-300" },
          { label: "Rejected", value: stats.rejected, tone: "text-red-300" },
          { label: "Average AI score", value: stats.avg != null ? stats.avg.toFixed(1) : "—", tone: "text-teal-300" },
        ].map((item) => (
          <div key={item.label} className="glass-card px-4 py-3">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className={`text-2xl font-semibold mt-0.5 ${item.tone ?? "text-white"}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <select
            value={selectedFormId ?? ""}
            onChange={(e) => handleFormFilter(e.target.value)}
            className="form-input w-full lg:w-72"
          >
            <option value="">All Forms</option>
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>

          <div className="flex-1 relative">
            <Search className="absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search names, emails or answers..."
              className="form-input pl-11 w-full"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="btn-ghost inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm disabled:opacity-40"
          >
            <Download size={16} /> Export CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "pending", "approved", "rejected"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setStatusFilter(v)}
              className={`${chip} capitalize ${statusFilter === v ? "border-teal-400 bg-teal-500/10 text-white" : "border-ocean-700 text-slate-400 hover:text-white"}`}
            >
              {v === "all" ? "All status" : v}
            </button>
          ))}

          <span className="w-px h-5 bg-ocean-700 mx-1" />

          {([
            ["all", "Any AI view"],
            ["approve", "AI: approve"],
            ["consider", "AI: look closer"],
            ["reject", "AI: reject"],
            ["none", "Not reviewed"],
          ] as const).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setAiFilter(v)}
              className={`${chip} ${aiFilter === v ? "border-teal-400 bg-teal-500/10 text-white" : "border-ocean-700 text-slate-400 hover:text-white"}`}
            >
              {label}
            </button>
          ))}

          <span className="w-px h-5 bg-ocean-700 mx-1" />

          <button
            type="button"
            onClick={() => setSort(sort === "newest" ? "score" : "newest")}
            className={`${chip} border-ocean-700 text-slate-400 hover:text-white`}
          >
            Sort: {sort === "newest" ? "newest first" : "highest AI score"}
          </button>
        </div>
      </div>

      {/* Bulk bar */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={pickUnreviewed} className="text-teal-300 hover:text-teal-200 text-xs">
          Select all not yet reviewed ({filtered.filter((s) => !s.ai_review).length})
        </button>
        {picked.size > 0 && (
          <>
            <button type="button" onClick={() => setPicked(new Set())} className="text-slate-500 hover:text-white text-xs">
              Clear
            </button>
            <button
              type="button"
              onClick={reviewPicked}
              disabled={!!bulk}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-500/15 text-teal-200 border border-teal-500/30 hover:bg-teal-500/25 text-sm disabled:opacity-60"
            >
              {bulk ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {bulk ? `Reviewing ${bulk.done} of ${bulk.total}...` : `AI review ${picked.size} selected`}
            </button>
          </>
        )}
      </div>

      {/* List */}
      <div className="space-y-2.5">
        {filtered.length === 0 && (
          <div className="glass-card p-12 text-center text-slate-500 text-sm">
            No submissions match these filters.
          </div>
        )}

        {filtered.map((sub) => {
          const rec = recommendationOf(sub.ai_review);
          const style = rec ? REC_STYLE[rec] : null;
          const name = submitterName(sub);
          const email = submitterEmail(sub);

          return (
            <div
              key={sub.id}
              className="glass-card flex items-center gap-3 sm:gap-4 px-4 py-3.5 hover:border-teal-500/40 transition-colors cursor-pointer"
              onClick={() => {
                setOpenId(sub.id);
                setTab(sub.ai_review ? "ai" : "answers");
              }}
            >
              <input
                type="checkbox"
                checked={picked.has(sub.id)}
                onClick={(e) => e.stopPropagation()}
                onChange={() => togglePick(sub.id)}
                className="h-4 w-4 flex-shrink-0 rounded border-ocean-600 bg-ocean-800 text-teal-500"
                aria-label={`Select ${name}`}
              />

              <span className="hidden sm:flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-ocean-700 text-white font-semibold">
                {name.charAt(0).toUpperCase()}
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-white font-medium truncate">{name}</p>
                <p className="text-xs text-slate-500 truncate">
                  {email ? `${email} · ` : ""}
                  {formatDateTime(sub.submitted_at)}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5 sm:hidden">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] border capitalize ${STATUS_CHIP[sub.status]}`}>
                    {sub.status}
                  </span>
                  {style && (
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] border ${style.chip}`}>{style.label}</span>
                  )}
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-2">
                {style && (
                  <span className={`px-3 py-1 rounded-full text-xs border ${style.chip}`}>{style.label}</span>
                )}
                <span className={`px-3 py-1 rounded-full text-xs border capitalize ${STATUS_CHIP[sub.status]}`}>
                  {sub.status}
                </span>
              </div>

              {sub.ai_review ? (
                <div className="flex flex-col items-center">
                  <ScoreRing score={Number(sub.ai_review.score ?? 0)} color={style?.ring ?? "#2dd4bf"} size={46} />
                  {(sub.ai_count ?? 0) > 1 && (
                    <span className="text-[10px] text-slate-500 mt-0.5">{sub.ai_count} reviews</span>
                  )}
                </div>
              ) : (
                <span className="w-[46px] text-center text-slate-600 text-xs">no AI</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Drawer */}
      <AnimatePresence>
        {selectedSubmission && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/70"
            onClick={(e) => e.target === e.currentTarget && setOpenId(null)}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="w-full max-w-2xl h-full bg-ocean-950 border-l border-ocean-700 flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="border-b border-ocean-700 px-5 py-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold truncate">{submitterName(selectedSubmission)}</h2>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {submitterEmail(selectedSubmission) || selectedSubmission.form?.title}
                    {" · "}
                    {formatDateTime(selectedSubmission.submitted_at)}
                  </p>
                  <span className={`inline-flex mt-2 px-2.5 py-0.5 rounded-full text-[11px] border capitalize ${STATUS_CHIP[selectedSubmission.status]}`}>
                    {selectedSubmission.status}
                  </span>
                </div>
                <button onClick={() => setOpenId(null)} className="text-slate-400 hover:text-white flex-shrink-0" aria-label="Close">
                  <X size={26} />
                </button>
              </div>

              <div className="flex gap-1 px-5 pt-3 border-b border-ocean-700">
                {([
                  ["answers", "Answers"],
                  ["ai", `AI review${selectedSubmission.ai_review ? ` · ${Number(selectedSubmission.ai_review.score)}/10` : ""}`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`px-4 py-2.5 text-sm border-b-2 -mb-px transition-colors ${
                      tab === key ? "border-teal-400 text-white" : "border-transparent text-slate-500 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-auto p-5">
                {tab === "ai" ? (
                  <ReviewPanel
                    key={selectedSubmission.id}
                    submissionId={selectedSubmission.id}
                    onChanged={() => router.refresh()}
                    canDecide={Boolean(selectedSubmission.form?.requires_review)}
                    onDecide={(action, note) => openReviewModal(selectedSubmission, action, note)}
                  />
                ) : (
                  <div className="space-y-6">
                    {selectedSubmission.values.map((val) => {
                      const isArchived = val.field?.is_active === false;
                      return (
                        <div key={val.id}>
                          <p className="text-xs text-slate-500 mb-1 font-mono tracking-wider">
                            {val.field?.label} {isArchived && "(Archived)"}
                          </p>
                          <p className="text-slate-200 break-words whitespace-pre-line">
                            {isFileValue(val) ? <FilePreview path={val.value} /> : val.value || "—"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {Boolean(selectedSubmission.form?.requires_review) && (
                <div className="flex gap-3 border-t border-ocean-700 px-5 py-4 bg-ocean-950">
                  {selectedSubmission.status !== "approved" && (
                    <button
                      type="button"
                      onClick={() => openReviewModal(selectedSubmission, "approved")}
                      disabled={updatingId === selectedSubmission.id}
                      className="flex-1 py-3 rounded-xl font-medium text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
                    >
                      Approve
                    </button>
                  )}
                  {selectedSubmission.status !== "rejected" && (
                    <button
                      type="button"
                      onClick={() => openReviewModal(selectedSubmission, "rejected")}
                      disabled={updatingId === selectedSubmission.id}
                      className="flex-1 py-3 rounded-xl font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Review Modal */}
      {reviewModal && (
        <ReviewModal
          action={reviewModal.action}
          submission={reviewModal.submission}
          note={reviewNote}
          saving={updatingId === reviewModal.submission.id}
          onNoteChange={setReviewNote}
          onClose={closeReviewModal}
          onSubmit={submitReview}
        />
      )}

      {/* Centered Result Modal */}
      <AnimatePresence>
        {resultModal?.visible && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[999] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
            onClick={() => setResultModal((prev) => (prev ? { ...prev, visible: false } : null))}
          >
            <motion.div
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, y: 20 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
              className="w-full max-w-md rounded-3xl border border-ocean-700 bg-ocean-950 p-8 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", damping: 12, stiffness: 200 }}
                className="mx-auto mb-4 flex h-24 w-24 items-center justify-center"
              >
                {resultModal.type === "success" ? (
                  <CheckCircle className="h-20 w-20 text-green-400" strokeWidth={1.5} />
                ) : (
                  <XCircle className="h-20 w-20 text-red-400" strokeWidth={1.5} />
                )}
              </motion.div>

              <h3 className="text-2xl font-bold text-white">
                {resultModal.type === "success" ? "Success!" : "Error"}
              </h3>
              <p className="mt-2 text-slate-300">{resultModal.message}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ==================== REVIEW MODAL ==================== */
function ReviewModal({
  action,
  submission,
  note,
  saving,
  onNoteChange,
  onClose,
  onSubmit,
}: {
  action: ReviewAction;
  submission: Submission;
  note: string;
  saving: boolean;
  onNoteChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const isApproval = action === "approved";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="w-full max-w-xl rounded-2xl border border-ocean-700 bg-ocean-950 shadow-2xl">
        <div className="border-b border-ocean-700/50 px-6 py-5">
          <h2 className="font-display text-xl font-bold text-white">
            {isApproval ? "Approve Submission" : "Reject Submission"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {submission.form?.title ?? "Form submission"}
          </p>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="rounded-xl border border-ocean-700/50 bg-ocean-900/50 p-4">
            <p className="text-xs font-mono text-slate-500 mb-1">Email placeholder</p>
            <p className="text-sm text-slate-300">
              Whatever you type here can appear in the email as{" "}
              <span className="font-mono text-teal-300">{"{{review_note}}"}</span>.
            </p>
          </div>

          <div>
            <label className="form-label">
              {isApproval ? "Approval note" : "Rejection reason"}
            </label>
            <textarea
              rows={6}
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              className="form-input resize-y"
              placeholder={
                isApproval
                  ? "Example: Welcome to OMSP. Please check your email for the next step."
                  : "Example: Your uploaded document was incomplete. Please submit again with the correct file."
              }
            />
          </div>

          <div className="rounded-xl border border-ocean-700/50 bg-ocean-900/40 p-4">
            <p className="text-xs font-mono text-slate-500 mb-2">Email preview value</p>
            <p className="text-sm text-slate-300 whitespace-pre-line">
              {note || "No review note added."}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-ocean-700/50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-ghost text-sm px-4 py-2"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={saving}
            className={`text-sm px-5 py-2.5 rounded-lg font-medium transition-all disabled:opacity-50 ${
              isApproval
                ? "bg-green-500/15 text-green-300 border border-green-500/30 hover:bg-green-500/20"
                : "bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/20"
            }`}
          >
            {saving
              ? isApproval
                ? "Approving..."
                : "Rejecting..."
              : isApproval
              ? "Confirm Approval"
              : "Confirm Rejection"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== FILE PREVIEW ==================== */
function FilePreview({ path }: { path: string }) {
  const { toast, confirm } = useAdminKit();
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileName = path.split("/").pop();

  async function loadFile() {
    try {
      setLoading(true);
      const supabase = createBrowserClient();
      const { data, error } = await supabase.storage
        .from("form-uploads")
        .createSignedUrl(path, 60 * 5);

      if (error || !data?.signedUrl) throw new Error("Failed to load file");
      setUrl(data.signedUrl);
    } catch {
      toast("Could not load file.", "error");
    } finally {
      setLoading(false);
    }
  }

  const isImage = path.toLowerCase().match(/\.(jpg|jpeg|png)$/);

  return (
    <div className="space-y-2">
      {!url ? (
        <button
          type="button"
          onClick={loadFile}
          className="text-teal-400 hover:text-teal-300 underline text-sm"
        >
          {loading ? "Loading..." : fileName ?? "View file"}
        </button>
      ) : isImage ? (
        <div className="space-y-2">
          <img src={url} alt="Uploaded file" className="max-h-48 rounded border border-ocean-700" />
          <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-400 underline">
            Open full image
          </a>
        </div>
      ) : (
        <div className="flex gap-3">
          <a href={url} target="_blank" rel="noopener noreferrer" className="text-teal-400 hover:text-teal-300 underline text-sm">
            Open document
          </a>
          <a href={url} target="_blank" rel="noopener noreferrer" download className="text-teal-400 hover:text-teal-300 underline text-sm">
            Download
          </a>
        </div>
      )}
    </div>
  );
}