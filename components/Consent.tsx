"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";
import {
  CONSENT_EVENT,
  OPEN_SETTINGS_EVENT,
  readConsent,
  writeConsent,
  type Consent as ConsentValue,
} from "@/lib/consent";
import { platform } from "@/lib/platform";

const META_ID = platform.metaPixelId;
const LINKEDIN_ID = process.env.NEXT_PUBLIC_LINKEDIN_PARTNER_ID;

export default function Consent() {
  const [consent, setConsent] = useState<ConsentValue | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const current = readConsent();
    setConsent(current);
    setOpen(current === null);
    const onChange = (e: Event) => setConsent((e as CustomEvent<ConsentValue>).detail);
    const onOpen = () => setOpen(true);
    window.addEventListener(CONSENT_EVENT, onChange);
    window.addEventListener(OPEN_SETTINGS_EVENT, onOpen);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onChange);
      window.removeEventListener(OPEN_SETTINGS_EVENT, onOpen);
    };
  }, []);

  function choose(value: ConsentValue) {
    const withdrew = consent === "all" && value === "necessary";
    writeConsent(value);
    setOpen(false);
    // Allerede indlæste scripts kan ikke fjernes – genindlæs siden, så de forsvinder.
    if (withdrew) location.reload();
  }

  return (
    <>
      {/* Meta-pixlen indlæses for alle besøgende (valgt af Nohr Marketing). LinkedIn kræver stadig samtykke. */}
      {META_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${META_ID}');fbq('track','PageView');`}
        </Script>
      )}
      {consent === "all" && LINKEDIN_ID && (
        <Script id="linkedin-insight" strategy="afterInteractive">
          {`window._linkedin_partner_id="${LINKEDIN_ID}";window._linkedin_data_partner_ids=window._linkedin_data_partner_ids||[];
window._linkedin_data_partner_ids.push(window._linkedin_partner_id);
(function(l){if(!l){window.lintrk=function(a,b){window.lintrk.q.push([a,b])};window.lintrk.q=[]}
var s=document.getElementsByTagName("script")[0];var b=document.createElement("script");
b.type="text/javascript";b.async=true;b.src="https://snap.licdn.com/li.lms-analytics/insight.min.js";
s.parentNode.insertBefore(b,s);})(window.lintrk);`}
        </Script>
      )}

      {open && (
        <div className="consent" role="dialog" aria-modal="false" aria-labelledby="consent-title">
          <h2 id="consent-title" className="consent__title">Cookies</h2>
          <p className="consent__text">
            Vi bruger cookies, for at siden virker, og Meta Pixel til at måle og målrette vores annoncer på
            Facebook og Instagram. Med dit samtykke bruger vi også cookies fra LinkedIn.{" "}
            <Link href="/cookiepolitik">Læs cookiepolitikken</Link>
          </p>
          <div className="consent__actions">
            <button type="button" className="btn btn--quiet" onClick={() => choose("necessary")}>
              Kun nødvendige
            </button>
            <button type="button" className="btn btn--quiet" onClick={() => choose("all")}>
              Accepter alle
            </button>
          </div>
        </div>
      )}
    </>
  );
}
