"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/* ------------------------------------------------------------------ */
/* Toasts + confirm dialog, mounted once in the admin shell            */
/* ------------------------------------------------------------------ */

type ToastKind = "success" | "error" | "info";
type Toast = { id: number; kind: ToastKind; message: string };

type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  tone?: "danger" | "warning" | "default";
};

type Ctx = {
  toast: (message: string, kind?: ToastKind) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const AdminKitContext = createContext<Ctx | null>(null);

const TOAST_STYLE: Record<ToastKind, string> = {
  success: "border-emerald-500/40 bg-emerald-950/90 text-emerald-100",
  error: "border-red-500/40 bg-red-950/90 text-red-100",
  info: "border-ocean-500/40 bg-ocean-900/95 text-slate-100",
};

const TONE_BUTTON: Record<NonNullable<ConfirmOptions["tone"]>, string> = {
  danger: "bg-red-600 hover:bg-red-500 text-white",
  warning: "bg-amber-500 hover:bg-amber-400 text-black",
  default: "bg-teal-500 hover:bg-teal-400 text-black",
};

export function AdminKitProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<
    (ConfirmOptions & { resolve: (v: boolean) => void }) | null
  >(null);
  const nextId = useRef(1);

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = nextId.current++;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(
      () => setToasts((prev) => prev.filter((t) => t.id !== id)),
      kind === "error" ? 6000 : 3500
    );
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setDialog({ ...options, resolve })),
    []
  );

  function close(result: boolean) {
    dialog?.resolve(result);
    setDialog(null);
  }

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dialog.resolve(false);
        setDialog(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <AdminKitContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={`pointer-events-auto w-full max-w-sm rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur ${TOAST_STYLE[t.kind]}`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {dialog && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-4 sm:items-center"
          onClick={() => close(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            className="glass-card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-white">{dialog.title}</h3>
            {dialog.message && (
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {dialog.message}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                autoFocus
                onClick={() => close(false)}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/15"
              >
                Cancel
              </button>
              <button
                onClick={() => close(true)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${TONE_BUTTON[dialog.tone ?? "default"]}`}
              >
                {dialog.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminKitContext.Provider>
  );
}

export function useAdminKit(): Ctx {
  const ctx = useContext(AdminKitContext);
  if (!ctx) throw new Error("useAdminKit must be used inside AdminKitProvider");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* Status badge with fixed class names (safe for Tailwind's scanner)   */
/* ------------------------------------------------------------------ */

const BADGE: Record<string, string> = {
  valid: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  approved: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  published: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  revoked: "bg-red-500/10 text-red-300 border-red-500/30",
  rejected: "bg-red-500/10 text-red-300 border-red-500/30",
  expired: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  pending: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  unread: "bg-sky-500/10 text-sky-300 border-sky-500/30",
  draft: "bg-slate-500/10 text-slate-300 border-slate-500/30",
};

export function StatusBadge({ status }: { status: string }) {
  const style =
    BADGE[status] ?? "bg-slate-500/10 text-slate-300 border-slate-500/30";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      {status}
    </span>
  );
}
