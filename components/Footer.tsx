"use client";

import Link from "next/link";
import Logo from "./Logo";
import { platform as site } from "@/lib/platform";
import { openCookieSettings } from "@/lib/consent";

export default function Footer() {
  const c = site.company;
  return (
    <footer className="footer">
      <div className="wrap footer__inner">
        <div className="footer__brand">
          <Logo />
          <p className="footer__note">
            Et gratis tjek af din hjemmeside og et uforpligtende prisoverslag.
          </p>
        </div>
        <nav className="footer__links" aria-label="Sidefod">
          <Link href="/spoergsmaal">Spørgsmål</Link>
          <Link href="/privatlivspolitik">Privatlivspolitik</Link>
          <Link href="/cookiepolitik">Cookiepolitik</Link>
          <button type="button" className="linklike" onClick={openCookieSettings}>
            Cookieindstillinger
          </button>
        </nav>
        <p className="footer__company">
          <em>
            {site.name} drives af {c.name}, CVR {c.cvr}, {c.street}, {c.zip} {c.city}.{" "}
            <a href={`mailto:${c.email}`}>{c.email}</a>
          </em>
        </p>
      </div>
    </footer>
  );
}
