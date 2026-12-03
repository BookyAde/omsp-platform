"use client";

import { useEffect, useMemo, useState } from "react";
import PolicyContent from "@/components/public/PolicyContent";
import {
  POLICY_META,
  POLICY_TYPES,
  type PolicyDocument,
  type PolicyType,
} from "@/lib/policy-meta";
import { useAdminKit } from "@/components/admin/AdminKit";

const inputClass =
  "mt-2 w-full rounded-xl border border-ocean-700 bg-ocean-950/70 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-400/70";

const STATUS_STYLES: Record<PolicyDocument["status"], string> = {
  published: "border-teal-400/20 bg-teal-400/10 text-teal-400",
  draft: "border-yellow-400/20 bg-yellow-400/10 text-yellow-300",
  archived: "border-slate-500/30 bg-slate-500/10 text-slate-400",
};

function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminPoliciesPage() {
  const { toast, confirm } = useAdminKit();
  const [docs, setDocs] = useState<PolicyDocument[]>([]);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<PolicyDocument | null>(null);

  const [policyType, setPolicyType] = useState<PolicyType>("privacy");
  const [version, setVersion] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);

  async function load() {
    try {
      setFetching(true);
      const res = await fetch("/api/policies");
      const data = await res.json();
      setDocs(Array.isArray(data) ? data : []);
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const liveByType = useMemo(() => {
    const map = new Map<PolicyType, PolicyDocument>();
    docs.forEach((d) => {
      if (d.status === "published") map.set(d.policy_type, d);
    });
    return map;
  }, [docs]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!file || !version.trim()) {
      setError("Add a version label and choose a Word (.docx) file.");
      return;
    }

    setSaving(true);

    const formData = new FormData();
    formData.append("policy_type", policyType);
    formData.append("version", version.trim());
    formData.append("effective_date", effectiveDate);
    formData.append("file", file);

    try {
      const res = await fetch("/api/policies", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || data?.message || "Upload failed.");
        return;
      }

      setNotice("Saved as a draft. Preview it, then publish when it looks right.");
      setVersion("");
      setFile(null);
      setFileKey((k) => k + 1);
      await load();
      setPreview(data as PolicyDocument);
    } finally {
      setSaving(false);
    }
  }

  async function act(id: string, action: "publish" | "archive") {
    if (
      action === "publish" &&
      !(await confirm({
        title: "Publish this version?",
        message: "It goes live on the website straight away and replaces the current one.",
        confirmLabel: "Publish",
      }))
    ) {
      return;
    }

    setBusyId(id);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/policies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || data?.message || "Action failed.");
        return;
      }

      setPreview(null);
      setNotice(action === "publish" ? "Published and live." : "Archived.");
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!(await confirm({ title: "Delete this draft?", confirmLabel: "Delete", tone: "danger" }))) return;

    setBusyId(id);
    setError("");

    try {
      const res = await fetch(`/api/policies/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || data?.message || "Delete failed.");
        return;
      }

      setPreview((p) => (p?.id === id ? null : p));
      await load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-gradient-to-r from-ocean-800 to-ocean-800/50 border border-ocean-700/50 px-7 py-6">
        <h2 className="font-display text-xl font-bold text-white">
          Policies & Legal
        </h2>

        <p className="text-slate-400 text-sm mt-1">
          Upload your Privacy Policy, Cookie Policy and Terms of Use as Word
          files. Headings, lists and tables carry over, and the public pages
          update as soon as you publish.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {POLICY_TYPES.map((type) => {
          const live = liveByType.get(type);

          return (
            <div
              key={type}
              className="rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-5"
            >
              <p className="text-sm font-semibold text-white">
                {POLICY_META[type].label}
              </p>

              {live ? (
                <>
                  <p className="mt-2 text-xs text-teal-400 font-mono">
                    Live: {live.version}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Effective {formatDate(live.effective_date)}
                  </p>
                  <a
                    href={POLICY_META[type].path}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-xs text-teal-300 hover:text-teal-200"
                  >
                    View public page
                  </a>
                </>
              ) : (
                <p className="mt-2 text-xs text-yellow-300">
                  Nothing published yet
                </p>
              )}
            </div>
          );
        })}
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

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={handleUpload}
          className="xl:col-span-1 rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-6 space-y-5 self-start"
        >
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Upload New Version
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Saved as a draft first, so nothing goes live by accident.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300">
              Policy
            </label>
            <select
              className={inputClass}
              value={policyType}
              onChange={(e) => setPolicyType(e.target.value as PolicyType)}
            >
              {POLICY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {POLICY_META[type].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300">
              Version label
            </label>
            <input
              className={inputClass}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="v1.0 or December 2026"
              maxLength={40}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300">
              Effective date
            </label>
            <input
              type="date"
              className={inputClass}
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300">
              Word document (.docx)
            </label>
            <input
              key={fileKey}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-2 block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-teal-500/20 file:px-4 file:py-2 file:text-sm file:font-medium file:text-teal-300 hover:file:bg-teal-500/30"
            />
            <p className="mt-2 text-xs text-slate-500">
              Up to 5MB. Images in the document are skipped.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary w-full justify-center py-3 disabled:opacity-60"
          >
            {saving ? "Converting..." : "Upload as draft"}
          </button>
        </form>

        <div className="xl:col-span-2 rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-6">
          <h3 className="font-display text-lg font-semibold text-white mb-4">
            All Versions
          </h3>

          {fetching ? (
            <p className="text-sm text-slate-400">Loading...</p>
          ) : docs.length === 0 ? (
            <p className="text-sm text-slate-400">
              No policies uploaded yet. Start with your Privacy Policy.
            </p>
          ) : (
            <ul className="divide-y divide-ocean-800/70">
              {docs.map((doc) => (
                <li
                  key={doc.id}
                  className="py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {POLICY_META[doc.policy_type].label}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {doc.version}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-mono ${
                          STATUS_STYLES[doc.status]
                        }`}
                      >
                        {doc.status}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-500 truncate">
                      Effective {formatDate(doc.effective_date)}
                      {doc.source_filename ? ` · ${doc.source_filename}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPreview(doc)}
                      className="rounded-lg border border-ocean-700 px-3 py-1.5 text-xs text-slate-200 hover:border-teal-400/50"
                    >
                      Preview
                    </button>

                    {doc.status !== "published" && (
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => act(doc.id, "publish")}
                        className="rounded-lg bg-teal-500/20 px-3 py-1.5 text-xs font-medium text-teal-300 hover:bg-teal-500/30 disabled:opacity-60"
                      >
                        Publish
                      </button>
                    )}

                    {doc.status === "published" && (
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => act(doc.id, "archive")}
                        className="rounded-lg border border-ocean-700 px-3 py-1.5 text-xs text-slate-300 hover:border-yellow-400/50 disabled:opacity-60"
                      >
                        Archive
                      </button>
                    )}

                    {doc.status === "draft" && (
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => remove(doc.id)}
                        className="rounded-lg border border-red-400/30 px-3 py-1.5 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-60"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ocean-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Policy preview"
        >
          <div className="my-8 w-full max-w-3xl rounded-2xl border border-ocean-700/60 bg-ocean-900 p-6 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">
                  {POLICY_META[preview.policy_type].label} · {preview.version}
                </p>
                <p className="text-xs text-slate-500">
                  Preview of how it will look on the site
                </p>
              </div>

              <div className="flex gap-2">
                {preview.status !== "published" && (
                  <button
                    type="button"
                    disabled={busyId === preview.id}
                    onClick={() => act(preview.id, "publish")}
                    className="btn-primary px-4 py-2 text-sm disabled:opacity-60"
                  >
                    Publish
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="rounded-lg border border-ocean-700 px-4 py-2 text-sm text-slate-200 hover:border-teal-400/50"
                >
                  Close
                </button>
              </div>
            </div>

            <PolicyContent doc={preview} />
          </div>
        </div>
      )}
    </div>
  );
}
