"use client";

import { trackEvent } from "@/lib/tracking";
import { groups, type Finding, type ScanResult, type Status } from "@/lib/scan-types";

const statusText: Record<Status, string> = { ok: "I orden", warn: "Kan forbedres", bad: "Bør rettes" };

function Icon({ status }: { status: Status }) {
  return (
    <span className={`ficon ficon--${status}`} aria-hidden="true">
      {status === "ok" ? (
        <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
      ) : status === "warn" ? (
        <svg viewBox="0 0 16 16"><path d="M8 4v5M8 11.6v.1" /></svg>
      ) : (
        <svg viewBox="0 0 16 16"><path d="M5 5l6 6M11 5l-6 6" /></svg>
      )}
    </span>
  );
}

export function FindingItem({ f, compact = false }: { f: Finding; compact?: boolean }) {
  return (
    <li className={`finding finding--${f.status}`}>
      <Icon status={f.status} />
      <div className="finding__body">
        <p className="finding__title">
          <span className="sr-only">{statusText[f.status]}: </span>
          {f.title}
        </p>
        <p className="finding__info">{f.info}</p>
        {!compact && f.why && <p className="finding__why">{f.why}</p>}
        {f.impact && <p className="finding__impact">{f.impact}</p>}
      </div>
    </li>
  );
}

export function counts(findings: Finding[]) {
  return {
    bad: findings.filter((f) => f.status === "bad").length,
    warn: findings.filter((f) => f.status === "warn").length,
    ok: findings.filter((f) => f.status === "ok").length,
  };
}

export function summaryLine(findings: Finding[]) {
  const c = counts(findings);
  const parts = [];
  if (c.bad) parts.push(`${c.bad} bør rettes`);
  if (c.warn) parts.push(`${c.warn} kan forbedres`);
  if (!parts.length) return `Vi tjekkede ${findings.length} ting, og alt er i orden.`;
  return `Vi tjekkede ${findings.length} ting. ${parts.join(", og ")}.`.replace(/^(.)/, (m) => m.toUpperCase());
}

export function ReportGate({ result, host, children }: { result: ScanResult; host: string; children: React.ReactNode }) {
  const c = counts(result.findings);
  return (
    <section className="section section--tint srep srep--gate" id="rapport" aria-labelledby="rapport-titel">
      <div className="wrap gate">
        <div>
          <h2 id="rapport-titel" className="h2">
            Få hele rapporten for {host}
          </h2>
          <p className="intro">
            Du har set det vigtigste. Den fulde rapport gennemgår alle {result.findings.length} punkter med forklaringer, tal og
            hvad der kan spares. Vi viser den her og sender den på mail, så du kan dele den med den, der står for siden.
          </p>
          <ul className="gate__groups" aria-label="Det står i rapporten">
            {groups.map((g) => {
              const list = result.findings.filter((f) => f.group === g.id);
              if (!list.length) return null;
              const gc = counts(list);
              return (
                <li key={g.id}>
                  <span className="gate__name">{g.title}</span>
                  <span className="gate__pills">
                    {gc.bad > 0 && <span className="pill pill--bad">{gc.bad} bør rettes</span>}
                    {gc.warn > 0 && <span className="pill pill--warn">{gc.warn} kan forbedres</span>}
                    {gc.bad + gc.warn === 0 && <span className="pill pill--ok">I orden</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="gate__total">
            I alt {c.bad} bør rettes, og {c.warn} kan forbedres.
          </p>
        </div>
        <div className="hero__form">{children}</div>
      </div>
    </section>
  );
}

/** Henvisning til Marketingtjekket – skarpere, når tjekket har fundet huller i måling og annoncer */
function MarketingNudge({ result, host }: { result: ScanResult; host: string }) {
  const gaps = result.findings.filter((f) => f.group === "marketing" && f.status !== "ok" && (f.id === "ga" || f.id === "ads"));
  const href = `https://www.marketingtjekket.dk/?side=${encodeURIComponent(host)}&utm_source=hjemmeside-tjekket&utm_medium=rapport&utm_campaign=krydssalg#start`;
  return (
    <aside className="nudge" aria-labelledby="nudge-titel">
      <div>
        <h3 id="nudge-titel" className="nudge__title">
          {gaps.length ? "Får du kunder nok ud af din markedsføring?" : "Vil du også have tjekket din markedsføring?"}
        </h3>
        <p className="nudge__text">
          {gaps.length
            ? `Tjekket fandt, at ${gaps
                .map((f) => (f.id === "ads" ? "annoncer ikke kan måles" : f.title.startsWith("Gammel") ? "siden bruger en gammel Google Analytics, der er lukket" : "besøg ikke bliver målt"))
                .join(", og at ")}. Så er det svært at se, hvad annoncerne giver. Marketingtjekket ser på dine annoncer, kanaler og budget og giver dig konkrete forslag.`
            : "Hjemmesiden er kun den ene halvdel. Marketingtjekket ser på dine annoncer, kanaler og budget og giver dig konkrete forslag. Det er også gratis og tager 2 minutter."}
        </p>
      </div>
      <a
        className="btn btn--light"
        href={href}
        target="_blank"
        rel="noopener"
        onClick={() => trackEvent("crosssell_click", { to: "marketingtjekket", from: "rapport" })}
      >
        Tjek min markedsføring
      </a>
    </aside>
  );
}

export default function ScanReport({ result, host, onFix, sentTo }: { result: ScanResult; host: string; onFix: () => void; sentTo?: string }) {
  const c = counts(result.findings);
  const toFix = c.bad + c.warn;

  return (
    <section className="section srep" id="rapport" aria-labelledby="rapport-titel">
      <div className="wrap">
        <div className="srep__head">
          <h2 id="rapport-titel" className="h2">
            Rapport for {host}
          </h2>
          <p className="intro">{summaryLine(result.findings)}</p>
          {sentTo && (
            <p className="srep__sent" role="status">
              Rapporten er også sendt til {sentTo}. Kan du ikke finde den, så kig i spam.
            </p>
          )}
          {sentTo && <MarketingNudge result={result} host={host} />}
        </div>

        <div className="srep__grid">
          <aside className="srep__aside">
            {result.screenshot && (
              <figure className="phone">
                <img src={result.screenshot} alt={`Sådan ser ${host} ud på en mobil`} width={180} height={320} />
                <figcaption>Sådan ser siden ud på en mobil, da Google målte den.</figcaption>
              </figure>
            )}
            {result.metrics.length > 0 && (
              <div className="facts">
                <h3 className="facts__title">Målt på mobil</h3>
                <dl>
                  {result.metrics.map((m) => (
                    <div key={m.id} className={`facts__row facts__row--${m.status}`}>
                      <dt>{m.label}</dt>
                      <dd>{m.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {result.field && <p className={`fieldnote fieldnote--${result.field.status}`}>{result.field.text}</p>}
            <div className="facts">
              <h3 className="facts__title">Om siden</h3>
              <dl>
                <div className="facts__row">
                  <dt>Bygget med</dt>
                  <dd>{result.cms || "Ukendt"}</dd>
                </div>
                <div className="facts__row">
                  <dt>Måling</dt>
                  <dd>{result.tracking.length ? result.tracking.join(", ") : "Ingen fundet"}</dd>
                </div>
              </dl>
            </div>
          </aside>

          <div className="srep__groups">
            {groups.map((g) => {
              const list = result.findings.filter((f) => f.group === g.id);
              if (!list.length) return null;
              const problems = list.filter((f) => f.status !== "ok");
              const fine = list.filter((f) => f.status === "ok");
              const gc = counts(list);
              return (
                <article key={g.id} className="rgroup" aria-labelledby={`g-${g.id}`}>
                  <header className="rgroup__head">
                    <h3 id={`g-${g.id}`} className="rgroup__title">
                      {g.title}
                    </h3>
                    <p className="rgroup__count">
                      {gc.bad > 0 && <span className="pill pill--bad">{gc.bad} bør rettes</span>}
                      {gc.warn > 0 && <span className="pill pill--warn">{gc.warn} kan forbedres</span>}
                      {gc.bad + gc.warn === 0 && <span className="pill pill--ok">Alt i orden</span>}
                    </p>
                  </header>
                  <p className="rgroup__lead">{g.lead}</p>
                  {problems.length > 0 && (
                    <ul className="findings">
                      {problems.map((f) => (
                        <FindingItem key={f.id} f={f} />
                      ))}
                    </ul>
                  )}
                  {fine.length > 0 && (
                    <details className="rgroup__ok" open={problems.length === 0}>
                      <summary>
                        {fine.length} ting er i orden
                      </summary>
                      <ul className="findings findings--ok">
                        {fine.map((f) => (
                          <FindingItem key={f.id} f={f} compact />
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              );
            })}

            <div className="srep__cta">
              <h3 className="srep__ctatitle">
                {toFix > 0 ? `Vi retter de ${toFix} ting til en fast pris` : "Siden er i god form"}
              </h3>
              <p>
                {toFix > 0
                  ? "Vi har allerede sat flueben ved det, tjekket fandt. Du får prisen inden for 2 hverdage, og den ændrer sig ikke."
                  : "Vil du holde den sådan, kan vi stå for hosting og opdateringer, så du får en rapport hver måned."}
              </p>
              <button type="button" className="btn btn--light" onClick={onFix}>
                {toFix > 0 ? "Få fast pris på at rette det" : "Hør om en serviceaftale"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
