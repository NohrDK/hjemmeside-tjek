export type Consent = "all" | "necessary";

const COOKIE = "mt_consent";
export const CONSENT_EVENT = "mt-consent-change";
export const OPEN_SETTINGS_EVENT = "mt-open-cookie-settings";

export function readConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )mt_consent=(all|necessary)/);
  return match ? (match[1] as Consent) : null;
}

export function writeConsent(value: Consent) {
  const maxAge = 60 * 60 * 24 * 180; // 6 måneder
  document.cookie = `${COOKIE}=${value}; Max-Age=${maxAge}; Path=/; SameSite=Lax${
    location.protocol === "https:" ? "; Secure" : ""
  }`;
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

export function hasMarketingConsent() {
  return readConsent() === "all";
}

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}
