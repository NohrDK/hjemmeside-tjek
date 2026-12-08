"use client";

import { useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/tracking";

declare global {
  interface Window {
    Calendly?: { initInlineWidget: (o: { url: string; parentElement: HTMLElement }) => void };
  }
}

const SCRIPT = "https://assets.calendly.com/assets/external/widget.js";

function loadCalendly(): Promise<void> {
  if (window.Calendly) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    const s = existing ?? document.createElement("script");
    s.addEventListener("load", () => resolve(), { once: true });
    s.addEventListener("error", () => reject(new Error("Calendly kunne ikke indlæses")), { once: true });
    if (!existing) {
      s.src = SCRIPT;
      s.async = true;
      document.body.appendChild(s);
    }
  });
}

/**
 * Calendly indlæses først, når brugeren klikker – så siden er hurtig,
 * og Calendlys cookies kun sættes, når man selv vælger at booke.
 */
export default function BookingInline({ url, label = "Vælg et tidspunkt →" }: { url: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !box.current) return;
    const el = box.current;
    loadCalendly()
      .then(() => {
        const sep = url.includes("?") ? "&" : "?";
        window.Calendly!.initInlineWidget({
          url: `${url}${sep}hide_gdpr_banner=1&utm_source=hjemmeside-tjekket&utm_medium=tak-side`,
          parentElement: el,
        });
        el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      })
      .catch(() => setFailed(true));

    // Calendly sender beskeder til siden, når der bookes. Ingen persondata sendes videre.
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== "https://calendly.com") return;
      const ev = (e.data as { event?: string })?.event;
      if (ev === "calendly.date_and_time_selected") trackEvent("booking_time_selected");
      if (ev === "calendly.event_scheduled") trackEvent("meeting_booked", { source: "tak-side" });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [open, url]);

  if (failed) {
    return (
      <a className="btn btn--light btn--wide booking__btn" href={url} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          className="btn btn--light btn--wide booking__btn"
          aria-expanded={open}
          aria-controls="calendly"
          onClick={() => {
            setOpen(true);
            trackEvent("booking_open", { source: "tak-side" });
          }}
        >
          {label}
        </button>
      )}
      <div
        id="calendly"
        ref={box}
        className={`booking__widget ${open ? "is-open" : ""}`}
        aria-label="Vælg et tidspunkt i kalenderen"
        hidden={!open}
      >
        {open && <p className="booking__loading">Henter kalenderen …</p>}
      </div>
    </>
  );
}
