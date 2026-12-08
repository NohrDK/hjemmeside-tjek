"use client";

/**
 * Cloudflare Turnstile – usynligt bot-filter.
 * Almindelige besøgende ser intet. Kun hvis Cloudflare er i tvivl, vises en lille boks, man klikker i.
 * Uden NEXT_PUBLIC_TURNSTILE_SITE_KEY gør koden ingenting, så siden virker, før nøglerne er sat op.
 */

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  execute: (id: string) => void;
  reset: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
let scriptPromise: Promise<void> | null = null;
let widgetId: string | null = null;
let pending: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;

export const turnstileEnabled = () => !!SITE_KEY;

/** Hent scriptet i forvejen, fx når man klikker i adressefeltet, så scanningen ikke venter på det */
export function preloadTurnstile() {
  if (!SITE_KEY || scriptPromise) return scriptPromise ?? Promise.resolve();
  scriptPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Bot-filteret kunne ikke hentes."));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/** Få et engangs-token til én scanning. Container er et tomt element, hvor en evt. boks kan vises. */
export async function getTurnstileToken(container: HTMLElement): Promise<string> {
  if (!SITE_KEY) return "";
  await preloadTurnstile();
  const ts = window.turnstile;
  if (!ts) throw new Error("Bot-filteret kunne ikke hentes.");
  return new Promise<string>((resolve, reject) => {
    pending = { resolve, reject };
    const timer = setTimeout(() => {
      pending?.reject(new Error("Bekræftelsen tog for lang tid. Prøv igen."));
      pending = null;
    }, 30000);
    const done = (fn: () => void) => {
      clearTimeout(timer);
      fn();
      pending = null;
    };
    if (!widgetId) {
      widgetId = ts.render(container, {
        sitekey: SITE_KEY,
        execution: "execute",
        appearance: "interaction-only",
        language: "da",
        callback: (t: string) => pending && done(() => pending!.resolve(t)),
        "error-callback": () => pending && done(() => pending!.reject(new Error("Vi kunne ikke bekræfte, at du ikke er en robot. Genindlæs siden, og prøv igen."))),
        "expired-callback": () => widgetId && ts.reset(widgetId),
      });
    } else {
      ts.reset(widgetId);
    }
    ts.execute(widgetId);
  });
}
