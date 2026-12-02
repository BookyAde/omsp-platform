/**
 * lib/consent.ts
 *
 * Browser-side cookie and tracking consent. Client code only.
 *
 * "accepted"  = visitor allows analytics-style tracking (visitor ID, page views).
 * "essential" = visitor declined; only strictly necessary storage is used.
 */

export type CookieConsent = "accepted" | "essential";

const STORAGE_KEY = "omsp_cookie_consent";
const CHANGE_EVENT = "omsp:cookie-consent-change";
const REOPEN_EVENT = "omsp:cookie-consent-reopen";

const TRACKING_KEYS = {
  local: ["omsp_visitor_id"],
  session: ["omsp_session_id"],
};

export function getCookieConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;

  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "accepted" || value === "essential" ? value : null;
  } catch {
    return null;
  }
}

function clearTrackingStorage() {
  try {
    TRACKING_KEYS.local.forEach((key) => window.localStorage.removeItem(key));
    TRACKING_KEYS.session.forEach((key) =>
      window.sessionStorage.removeItem(key)
    );
  } catch {
    // Storage can be unavailable (private mode); nothing to clear.
  }
}

export function setCookieConsent(choice: CookieConsent) {
  try {
    window.localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // If storage is blocked we simply ask again next visit.
  }

  if (choice === "essential") {
    clearTrackingStorage();
  }

  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: choice }));
}

export function onCookieConsentChange(
  handler: (choice: CookieConsent | null) => void
) {
  const listener = () => handler(getCookieConsent());

  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);

  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Lets a visitor change their mind (for example from a footer link). */
export function reopenCookieSettings() {
  window.dispatchEvent(new CustomEvent(REOPEN_EVENT));
}

export function onCookieSettingsReopen(handler: () => void) {
  window.addEventListener(REOPEN_EVENT, handler);
  return () => window.removeEventListener(REOPEN_EVENT, handler);
}
