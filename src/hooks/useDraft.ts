"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PREFIX = "omsp_draft:";

/**
 * Keeps an unsaved editor alive across refreshes, tab closes and crashes.
 *
 * - On mount it looks for a saved draft and hands it to onRestore.
 * - After that it saves the latest value shortly after every change.
 * - Call clear() once the real save succeeds so the draft does not come back.
 *
 * `hasContent` stops an empty, untouched editor from storing a draft.
 * Files cannot be stored, so attachments are never part of a draft.
 */
export function useDraft<T>(
  key: string,
  value: T,
  onRestore: (draft: T) => void,
  hasContent: boolean,
  options: { maxAgeMs?: number; enabled?: boolean } = {}
) {
  const { maxAgeMs, enabled = true } = options;
  const storageKey = PREFIX + key;
  const [ready, setReady] = useState(false);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const restoreRef = useRef(onRestore);
  restoreRef.current = onRestore;

  // Restore once, before anything is written.
  useEffect(() => {
    if (!enabled) {
      setReady(true);
      return;
    }

    try {
      const raw = localStorage.getItem(storageKey);

      if (raw) {
        const parsed = JSON.parse(raw) as { value: T; savedAt: number };

        const tooOld = maxAgeMs && Date.now() - (parsed?.savedAt ?? 0) > maxAgeMs;

        if (tooOld) {
          localStorage.removeItem(storageKey);
        } else if (parsed && parsed.value !== undefined) {
          restoreRef.current(parsed.value);
          setRestoredAt(parsed.savedAt ?? Date.now());
        }
      }
    } catch {
      // A broken draft is not worth blocking the editor for.
    }

    setReady(true);
  }, [storageKey, enabled, maxAgeMs]);

  // Save after changes, debounced.
  useEffect(() => {
    if (!ready || !enabled) return;

    const timer = setTimeout(() => {
      try {
        if (hasContent) {
          localStorage.setItem(
            storageKey,
            JSON.stringify({ value, savedAt: Date.now() })
          );
        } else {
          localStorage.removeItem(storageKey);
        }
      } catch {
        // Storage full or blocked: carry on without a draft.
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [value, hasContent, ready, storageKey, enabled]);

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {}
  }, [storageKey]);

  const dismiss = useCallback(() => setRestoredAt(null), []);

  return { restoredAt, clear, dismiss, ready };
}
