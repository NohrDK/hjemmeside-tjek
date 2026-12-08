"use client";

import { track as vercelTrack } from "@vercel/analytics";
import { hasMarketingConsent } from "./consent";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    lintrk?: (...args: unknown[]) => void;
    dataLayer?: Record<string, unknown>[];
  }
}

type Params = Record<string, string | number | boolean>;

/**
 * Formular-events: form_start, form_step_complete, generate_lead.
 * Send ALDRIG personoplysninger (navn, mail, telefon, hjemmeside) i params.
 * - Vercel Analytics er cookiefri og kører altid (custom events kræver Vercel Pro).
 * - dataLayer klargøres til evt. Google Tag Manager senere.
 * - Meta får kun events med samtykke.
 */
export function trackEvent(name: string, params: Params = {}) {
  try {
    vercelTrack(name, params);
  } catch {}
  try {
    (window.dataLayer ||= []).push({ event: name, ...params });
  } catch {}
  // Meta-pixlen kører for alle besøgende, så hændelser sendes uanset cookievalg
  if (name !== "generate_lead") {
    try {
      window.fbq?.("trackCustom", name, params);
    } catch {}
  }
}

/** Lead-konvertering til Meta (deles event_id med serverens CAPI-kald, så den ikke tælles dobbelt) og LinkedIn */
export function trackLead(eventId: string, params: Params = {}) {
  trackEvent("generate_lead", params);
  try {
    window.fbq?.("track", "Lead", {}, { eventID: eventId });
  } catch {}
  // LinkedIn kræver stadig samtykke
  if (!hasMarketingConsent()) return;
  try {
    const conversionId = process.env.NEXT_PUBLIC_LINKEDIN_CONVERSION_ID;
    if (conversionId) window.lintrk?.("track", { conversion_id: Number(conversionId) });
  } catch {}
}

export function getCookie(name: string) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

/** Kampagnedata fra den aktuelle URL. Gemmes ikke i browseren – sendes kun med formularen. */
export function readAttribution() {
  const p = new URLSearchParams(location.search);
  const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "li_fat_id"];
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = p.get(k);
    if (v) out[k] = v.slice(0, 200);
  }
  out.landing_page = location.pathname;
  if (document.referrer && !document.referrer.startsWith(location.origin)) out.referrer = document.referrer.slice(0, 300);
  return out;
}
