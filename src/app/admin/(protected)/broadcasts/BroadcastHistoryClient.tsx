"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAdminKit } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import { buttonClass, EmptyState, IconButton } from "@/components/admin/ui";

type Broadcast = {
  id: string;
  subject: string;
  audience: string;
  audience_label: string;
  sender_type?: string | null;
  sent_count: number;
  failed_count: number;
  created_at: string;
};

function formatSender(senderType?: string | null) {
  if (senderType === "admin") return "OMSP Admin";
  if (senderType === "support") return "OMSP Support";
  return "OMSP Team";
}

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function BroadcastHistoryClient({ broadcasts }: { broadcasts: Broadcast[] }) {
  const router = useRouter();
  const { toast, confirm } = useAdminKit();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function remove(b: Broadcast) {
    const ok = await confirm({
      title: "Delete this broadcast record?",
      message: `"${b.subject}". The emails already sent can't be recalled; this only removes the record.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;

    setDeletingId(b.id);
    try {
      const res = await fetch(`/api/broadcasts/${b.id}`, { method: "DELETE" });
      if (!res.ok) {
        toast("Failed to delete the broadcast.", "error");
        return;
      }
      toast("Broadcast deleted.", "success");
      router.refresh();
    } catch {
      toast("Something went wrong.", "error");
    } finally {
      setDeletingId(null);
    }
  }

  if (broadcasts.length === 0) {
    return (
      <EmptyState
        icon="megaphone"
        title="No broadcasts yet"
        message="Send your first email to applicants, members or a custom list."
        action={
          <Link href="/admin/broadcasts/new" className={buttonClass("primary")}>
            <Icon name="plus" className="h-4 w-4" /> New broadcast
          </Link>
        }
      />
    );
  }

  return (
    <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-ocean-900/60">
      {broadcasts.map((b) => {
        const total = b.sent_count + b.failed_count;
        const pct = total > 0 ? Math.round((b.sent_count / total) * 100) : 0;
        return (
          <li key={b.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
            <Link href={`/admin/broadcasts/${b.id}`} className="flex min-w-0 flex-1 items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-500/15 text-teal-300">
                <Icon name="megaphone" className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">{b.subject}</span>
                <span className="block truncate text-xs text-slate-400">{b.audience_label}</span>
                <span className="block text-xs text-slate-500">
                  {formatSender(b.sender_type)} · {when(b.created_at)}
                </span>
              </span>
            </Link>

            <div className="flex items-center gap-4 sm:w-64">
              <div className="flex-1">
                <div className="h-1.5 overflow-hidden rounded-full bg-red-500/30">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  <span className="text-emerald-300">{b.sent_count} sent</span>
                  {b.failed_count > 0 && <span className="text-red-300"> · {b.failed_count} failed</span>}
                </p>
              </div>
              <IconButton
                icon="trash"
                label="Delete broadcast"
                disabled={deletingId === b.id}
                onClick={() => remove(b)}
                className="hover:!text-red-300"
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
