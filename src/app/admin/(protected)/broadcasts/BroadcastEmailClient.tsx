"use client";

import { useMemo, useState } from "react";
import { useDraft } from "@/hooks/useDraft";
import DraftNotice from "@/components/forms/DraftNotice";
import { useRouter } from "next/navigation";

type AudienceType =
  | "users"
  | "form_applicants"
  | "selected_users"
  | "manual_emails";

type UserAudience = "all" | "promotional" | "admins";
type SubmissionStatus = "all" | "pending" | "approved" | "rejected";
type SenderType = "admin" | "team" | "support";

type FormOption = {
  id: string;
  title: string;
};

type UserOption = {
  id: string;
  full_name?: string | null;
  email: string | null;
  role?: string | null;
  email_promotions?: boolean | null;
};

type Result = {
  success?: boolean;
  total_recipients?: number;
  sent_count?: number;
  failed_count?: number;
  error?: string;
};

type Props = {
  forms: FormOption[];
  users?: UserOption[];
  onSuccess?: () => void;
};

export default function BroadcastEmailClient({
  forms,
  users = [],
  onSuccess,
}: Props) {
  const router = useRouter();

  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const [senderType, setSenderType] = useState<SenderType>("team");

  const [audienceType, setAudienceType] = useState<AudienceType>("users");

  const [userAudience, setUserAudience] = useState<UserAudience>("all");

  const [formId, setFormId] = useState("");

  const [submissionStatus, setSubmissionStatus] =
    useState<SubmissionStatus>("all");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [manualEmails, setManualEmails] = useState("");

  const draftValue = useMemo(
    () => ({ subject, message, senderType, audienceType, userAudience, formId, submissionStatus, selectedUserIds, manualEmails }),
    [subject, message, senderType, audienceType, userAudience, formId, submissionStatus, selectedUserIds, manualEmails]
  );

  const draft = useDraft(
    "broadcast",
    draftValue,
    (d) => {
      setSubject(d.subject); setMessage(d.message); setSenderType(d.senderType);
      setAudienceType(d.audienceType); setUserAudience(d.userAudience);
      setFormId(d.formId); setSubmissionStatus(d.submissionStatus);
      setSelectedUserIds(d.selectedUserIds); setManualEmails(d.manualEmails);
    },
    subject.trim() !== "" || message.trim() !== "" || manualEmails.trim() !== ""
  );

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  // 👇 NEW: attachments state
  const [attachments, setAttachments] = useState<File[]>([]);

  const filteredUsers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) => {
      const name = String(user.full_name ?? "").toLowerCase();
      const email = String(user.email ?? "").toLowerCase();
      const role = String(user.role ?? "").toLowerCase();
      return name.includes(query) || email.includes(query) || role.includes(query);
    });
  }, [searchTerm, users]);

  function toggleUser(userId: string) {
    setSelectedUserIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );
  }

  function parseManualEmails() {
    return manualEmails
      .split(/[\n,]+/)
      .map((email) => email.trim())
      .filter(Boolean);
  }

  // 👇 NEW: remove attachment by index
  function removeAttachment(index: number) {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setResult(null);

    try {
      // Build FormData instead of JSON
      const formData = new FormData();
      formData.append("subject", subject);
      formData.append("message", message);
      formData.append("sender_type", senderType);
      formData.append("audience_type", audienceType);

      if (audienceType === "users") {
        formData.append("user_audience", userAudience);
      } else if (audienceType === "form_applicants") {
        formData.append("form_id", formId);
        formData.append("submission_status", submissionStatus);
      } else if (audienceType === "selected_users") {
        formData.append("selected_user_ids", JSON.stringify(selectedUserIds));
      } else if (audienceType === "manual_emails") {
        formData.append("manual_emails", JSON.stringify(parseManualEmails()));
      }

      // Append each file
      attachments.forEach((file) => {
        formData.append("attachments", file);
      });

      const res = await fetch("/api/broadcasts", {
        method: "POST",
        // ❗ Do NOT set Content-Type header – browser will set multipart/form-data
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setResult({
          success: false,
          error: data.error || "Failed to send broadcast",
        });
        return;
      }

      setResult({
        success: true,
        total_recipients: data.total_recipients ?? 0,
        sent_count: data.sent_count ?? 0,
        failed_count: data.failed_count ?? 0,
      });

      draft.clear();

      if (onSuccess) {
        onSuccess();
      } else {
        router.refresh();
        setSubject("");
        setMessage("");
        setManualEmails("");
        setSelectedUserIds([]);
        setAttachments([]); // 👈 clear attachments
      }
    } catch {
      setResult({
        success: false,
        error: "Something went wrong",
      });
    } finally {
      setLoading(false);
    }
  }

  const canSend =
    subject.trim().length > 0 &&
    message.trim().length > 0 &&
    !loading &&
    (audienceType === "users" ||
      (audienceType === "form_applicants" && Boolean(formId)) ||
      (audienceType === "selected_users" && selectedUserIds.length > 0) ||
      (audienceType === "manual_emails" && parseManualEmails().length > 0));

  return (
    <div className="glass-card mt-6 max-w-4xl p-6">
      <DraftNotice
        restoredAt={draft.restoredAt}
        onKeep={draft.dismiss}
        onDiscard={() => {
          draft.clear();
          window.location.reload();
        }}
      />
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
            Subject
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Enter email subject"
            className="form-input w-full py-2.5 text-sm"
            required
          />
        </div>

        {/* 👇 NEW: Attachments UI */}
        <div>
          <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
            Attachments (optional, max 5MB each)
          </label>
          <input
            type="file"
            multiple
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              setAttachments((prev) => [...prev, ...files]);
            }}
            className="form-input w-full py-2.5 text-sm"
          />
          {attachments.length > 0 && (
            <ul className="mt-2 space-y-1">
              {attachments.map((file, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between text-sm text-slate-300"
                >
                  <span>
                    {file.name} ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    className="text-red-400 text-xs hover:text-red-300"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-slate-500">
            You can attach multiple files. Total size should not exceed 20MB.
          </p>
        </div>

        {/* Rest of the form remains exactly the same */}
        <div>
          <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
            Message
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your broadcast message..."
            className="form-input min-h-[220px] w-full py-2.5 text-sm"
            required
          />
        </div>

        <div>
          <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
            Send From
          </label>
          <select
            value={senderType}
            onChange={(e) => setSenderType(e.target.value as SenderType)}
            className="form-input w-full py-2.5 text-sm"
          >
            <option value="team">OMSP Team • team@omspglobal.org</option>
            <option value="admin">OMSP Admin • admin@omspglobal.org</option>
            <option value="support">OMSP Support • support@omspglobal.org</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
            Audience Type
          </label>
          <select
            value={audienceType}
            onChange={(e) => setAudienceType(e.target.value as AudienceType)}
            className="form-input w-full py-2.5 text-sm"
          >
            <option value="users">Registered users</option>
            <option value="form_applicants">Form applicants</option>
            <option value="selected_users">Selected registered users</option>
            <option value="manual_emails">Manual email addresses</option>
          </select>
        </div>

        {audienceType === "users" && (
          <div>
            <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
              User Audience
            </label>
            <select
              value={userAudience}
              onChange={(e) => setUserAudience(e.target.value as UserAudience)}
              className="form-input w-full py-2.5 text-sm"
            >
              <option value="all">All users</option>
              <option value="promotional">Promotional users only</option>
              <option value="admins">Admins only</option>
            </select>
          </div>
        )}

        {audienceType === "form_applicants" && (
          <div className="space-y-5">
            <div>
              <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
                Select Form
              </label>
              <select
                value={formId}
                onChange={(e) => setFormId(e.target.value)}
                className="form-input w-full py-2.5 text-sm"
                required
              >
                <option value="">Choose a form</option>
                {forms.map((form) => (
                  <option key={form.id} value={form.id}>
                    {form.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
                Submission Status
              </label>
              <select
                value={submissionStatus}
                onChange={(e) =>
                  setSubmissionStatus(e.target.value as SubmissionStatus)
                }
                className="form-input w-full py-2.5 text-sm"
              >
                <option value="all">All applicants</option>
                <option value="pending">Pending applicants</option>
                <option value="approved">Approved applicants</option>
                <option value="rejected">Rejected applicants</option>
              </select>
            </div>
          </div>
        )}

        {audienceType === "selected_users" && (
          <div className="space-y-4">
            <div>
              <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
                Search Users
              </label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, email, or role"
                className="form-input w-full py-2.5 text-sm"
              />
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-ocean-700/50">
              {filteredUsers.length === 0 ? (
                <div className="p-5 text-sm text-slate-500">No users found.</div>
              ) : (
                filteredUsers.map((user) => (
                  <label
                    key={user.id}
                    className="flex cursor-pointer items-center gap-3 border-b border-ocean-700/30 px-4 py-3 transition-colors hover:bg-ocean-800/40"
                  >
                    <input
                      type="checkbox"
                      checked={selectedUserIds.includes(user.id)}
                      onChange={() => toggleUser(user.id)}
                      className="h-4 w-4"
                    />
                    <div>
                      <p className="text-sm font-medium text-white">
                        {user.full_name || "Unnamed user"}
                      </p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                    {user.role && (
                      <span className="ml-auto rounded-full bg-ocean-700/60 px-2.5 py-1 text-xs text-slate-400">
                        {user.role}
                      </span>
                    )}
                  </label>
                ))
              )}
            </div>

            <p className="text-xs text-slate-500">
              Selected users: {selectedUserIds.length}
            </p>
          </div>
        )}

        {audienceType === "manual_emails" && (
          <div>
            <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-slate-500">
              Manual Email Addresses
            </label>
            <textarea
              value={manualEmails}
              onChange={(e) => setManualEmails(e.target.value)}
              placeholder="Enter emails separated by commas or new lines"
              className="form-input min-h-[140px] w-full py-2.5 text-sm"
            />
            <p className="mt-2 text-xs leading-5 text-slate-500">
              You can send themed OMSP emails to people who are not registered
              on the platform.
            </p>
          </div>
        )}

        {audienceType === "form_applicants" && (
          <div className="rounded-xl border border-teal-400/20 bg-teal-400/10 px-4 py-3 text-sm text-teal-300">
            This will send emails to applicants from the selected form. The form
            must contain an email field.
          </div>
        )}

        {result && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              result.success
                ? "border-green-500/30 bg-green-500/10 text-green-400"
                : "border-red-500/30 bg-red-500/10 text-red-400"
            }`}
          >
            {result.success ? (
              <p>
                Broadcast sent successfully. Recipients:{" "}
                <strong>{result.total_recipients}</strong>, Sent:{" "}
                <strong>{result.sent_count}</strong>, Failed:{" "}
                <strong>{result.failed_count}</strong>
              </p>
            ) : (
              <p>{result.error}</p>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canSend}
            className="btn-primary px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Sending..." : "Send Broadcast"}
          </button>
        </div>
      </form>
    </div>
  );
}