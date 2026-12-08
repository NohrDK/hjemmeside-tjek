"use client";

import { openCookieSettings } from "@/lib/consent";

export default function CookieSettingsButton() {
  return (
    <button type="button" className="btn btn--ghost" onClick={openCookieSettings}>
      Åbn cookieindstillinger
    </button>
  );
}
