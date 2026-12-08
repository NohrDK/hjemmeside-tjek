"use client";

import { useEffect, useRef, useState } from "react";
import FormEngine from "./form/FormEngine";
import type { ScanResult } from "@/lib/scan-types";
import ScanReport, { FindingItem, ReportGate, summaryLine } from "./ScanReport";
import type { Answers, Step } from "@/lib/form-schema";
import { trackEvent } from "@/lib/tracking";
import { getTurnstileToken, preloadTurnstile } from "@/lib/turnstile-client";

type Flow = { key: string; label: string; steps: readonly Step[] | Step[] };
type Props = {
  title: string;
  lead: string;
  trust: string[];
  flows: { fix: Flow; ny: Flow; rapport: Flow };
  platformKey: string;
  fallbackEmail: string;
  sender: string;
};

const loadingSteps = ["Åbner hjemmesiden", "Måler hastighed på mobil", "Tjekker synlighed på Google", "Kigger på kontakt og tillid", "Leder efter måling og sporing", "Samler rapporten"];

function band(score: number) {
  return score >= 90 ? "good" : score >= 50 ? "mid" : "bad";
}
function verdict(score: number) {
  return score >= 90 ? "God" : score >= 50 ? "Kan forbedres" : "Bør rettes";
}

function Gauge({ label, score }: { label: string; score: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className={`gauge gauge--${band(score)}`}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={r} className="gauge__bg" />
        <circle cx="40" cy="40" r={r} className="gauge__fg" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="gauge__num">{score}</span>
      <span className="gauge__label">{label}</span>
      <span className="gauge__verdict">{verdict(score)}</span>
    </div>
  );
}

/** Oversæt scannerens fund til forvalgte rettelser i formularen */
function fixesFromScan(r: ScanResult | null): string[] {
  if (!r) return [];
  const out = new Set<string>();
  for (const f of r.findings) if (f.status !== "ok" && f.fix) out.add(f.fix);
  return [...out];
}

export default function ScannerFlow({ title, lead, trust, flows, platformKey, fallbackEmail, sender }: Props) {
  const [flow, setFlow] = useState<"fix" | "ny">("fix");
  const [url, setUrl] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loadStep, setLoadStep] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const [sentTo, setSentTo] = useState("");
  /** Kontaktoplysninger fra den fulde rapport, så prisformularen ikke spørger igen */
  const [known, setKnown] = useState<Record<string, string> | null>(null);
  const tsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state !== "loading") return;
    setLoadStep(0);
    const t = setInterval(() => setLoadStep((s) => Math.min(s + 1, loadingSteps.length - 1)), 5000);
    return () => clearInterval(t);
  }, [state]);

  async function scan(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) {
      setError("Skriv adressen på din hjemmeside, fx dinvirksomhed.dk");
      setState("error");
      return;
    }
    setState("loading");
    setError("");
    setSentTo("");
    trackEvent("scan_start", { platform: platformKey });
    try {
      const token = tsRef.current ? await getTurnstileToken(tsRef.current) : "";
      const res = await fetch(`/api/scan?url=${encodeURIComponent(url.trim())}`, {
        headers: token ? { "x-turnstile-token": token } : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tjekket mislykkedes. Prøv igen.");
      setResult(data);
      setState("done");
      window.dispatchEvent(new Event("scan:done"));
      trackEvent("scan_complete", { platform: platformKey, performance: data.scores?.performance ?? -1 });
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  function toForm(next: "fix" | "ny" = "fix") {
    setFlow(next);
    trackEvent("flow_select", { platform: platformKey, flow: next });
    document.getElementById("start")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.querySelector<HTMLElement>("#start .engine__title")?.focus({ preventScroll: true }), 500);
  }

  const bad = result?.findings.filter((f) => f.status === "bad") ?? [];
  const warn = result?.findings.filter((f) => f.status === "warn") ?? [];
  const scanSummary = result
    ? {
        scan_url: result.url,
        scan_performance: result.scores?.performance ?? "",
        scan_seo: result.scores?.seo ?? "",
        scan_accessibility: result.scores?.accessibility ?? "",
        scan_best_practices: result.scores?.bestPractices ?? "",
        scan_problems: [
          `Samlet ${result.overall}/100.`,
          bad.length ? `Bør rettes: ${bad.map((f) => f.title).join("; ")}.` : "",
          warn.length ? `Kan forbedres: ${warn.map((f) => f.title).join("; ")}.` : "",
        ].filter(Boolean).join(" "),
        scan_facts: [`Bygget med: ${result.cms || "ukendt"}`, `Måling: ${result.tracking.join(", ") || "ingen fundet"}`].join(". "),
      }
    : undefined;
  const top = [...bad, ...warn].slice(0, 3);
  const signedReport = result?.sig
    ? (() => {
        // Samme felter som serveren har signeret: alt undtagen mobilbilledet, Googles fejltekst og selve signaturen
        const { screenshot: _s, psiDetail: _d, sig: _g, ...rest } = result;
        void _s;
        void _d;
        void _g;
        return rest;
      })()
    : undefined;
  const host = result ? result.url.replace(/^https?:\/\//, "") : "";

  return (
    <>
      <section className="hero">
        <div className="wrap hero__grid hero__grid--scan">
          <div className="hero__copy">
            <h1 className="hero__title">{title}</h1>
            <p className="hero__lead">{lead}</p>
            <form className="scanform" onSubmit={scan} noValidate>
              <label htmlFor="scan-url" className="scanform__label">
                Din hjemmeside
              </label>
              <div className="scanform__row">
                <input
                  id="scan-url"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="dinvirksomhed.dk"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onFocus={() => void preloadTurnstile()?.catch(() => {})}
                  aria-invalid={state === "error" ? true : undefined}
                  aria-describedby={state === "error" ? "scan-err" : undefined}
                  disabled={state === "loading"}
                />
                <button type="submit" className="btn" disabled={state === "loading"}>
                  {state === "loading" ? "Tjekker …" : "Tjek min hjemmeside"}
                </button>
              </div>
              <div ref={tsRef} className="scanform__ts" />
              {state === "error" && (
                <p id="scan-err" className="field__err" role="alert">
                  {error}
                </p>
              )}
              <div className="scanform__alt">
                <span>Skal du have en helt ny hjemmeside?</span>
                <button type="button" className="btn btn--ghost btn--small" onClick={() => toForm("ny")}>
                  Få pris på en ny →
                </button>
              </div>
            </form>
            <ul className="trust" aria-label="Det får du">
              {trust.map((t) => (
                <li key={t}>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="scanpanel" ref={resultRef} aria-live="polite">
            {state === "loading" && (
              <div className="scanpanel__loading">
                <div className="spinner" aria-hidden="true" />
                <p className="scanpanel__now">{loadingSteps[loadStep]} …</p>
                <ol className="scanpanel__steps">
                  {loadingSteps.map((s, i) => (
                    <li key={s} className={i < loadStep ? "is-done" : i === loadStep ? "is-now" : ""}>
                      {s}
                    </li>
                  ))}
                </ol>
                <p className="scanpanel__hint">Det tager typisk 15–30 sekunder.</p>
              </div>
            )}

            {state === "done" && result && (
              <div className="scanresult">
                <p className="scanresult__host">Resultat for {host}</p>
                <div className={`overall overall--${result.overall >= 80 ? "good" : result.overall >= 50 ? "mid" : "bad"}`}>
                  <p className="overall__num">
                    {result.overall}
                    <span>/100</span>
                  </p>
                  <div>
                    <p className="overall__label">Samlet karakter</p>
                    <p className="overall__text">{summaryLine(result.findings)}</p>
                  </div>
                </div>
                {result.scores ? (
                  <div className="gauges">
                    <Gauge label="Hastighed på mobil" score={result.scores.performance} />
                    <Gauge label="Google (SEO)" score={result.scores.seo} />
                    <Gauge label="Tilgængelighed" score={result.scores.accessibility} />
                    <Gauge label="Teknik" score={result.scores.bestPractices} />
                  </div>
                ) : (
                  <p className="scanresult__note">{result.psiError} Vi har stadig tjekket resten af siden.</p>
                )}
                {top.length > 0 && (
                  <>
                    <p className="scanresult__sub">Det vigtigste at rette</p>
                    <ul className="findings findings--short">
                      {top.map((f) => (
                        <FindingItem key={f.id} f={f} compact />
                      ))}
                    </ul>
                    {bad.length + warn.length > top.length && (
                      <p className="scanresult__more">
                        + {bad.length + warn.length - top.length} andre fund i den fulde rapport
                      </p>
                    )}
                  </>
                )}
                <div className="scanresult__actions">
                  <a className="btn btn--light btn--wide" href="#rapport">
                    {sentTo ? "Se hele rapporten" : "Få hele rapporten gratis"}
                  </a>
                  <button type="button" className="btn btn--ghost btn--wide" onClick={() => toForm("fix")}>
                    Få fast pris på at få det rettet
                  </button>
                </div>
              </div>
            )}

            {(state === "idle" || state === "error") && (
              <div className="scanpanel__empty">
                <div className="gauges gauges--ghost" aria-hidden="true">
                  {["Hastighed på mobil", "Google (SEO)", "Tilgængelighed", "Teknik"].map((l) => (
                    <div className="gauge" key={l}>
                      <svg viewBox="0 0 80 80">
                        <circle cx="40" cy="40" r="34" className="gauge__bg" />
                      </svg>
                      <span className="gauge__num">?</span>
                      <span className="gauge__label">{l}</span>
                    </div>
                  ))}
                </div>
                <p className="scanpanel__hint">Skriv din adresse, så måler vi din hjemmeside med Googles egne værktøjer.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {state === "done" && result && sentTo && <ScanReport result={result} host={host} onFix={() => toForm("fix")} sentTo={sentTo} />}
      {state === "done" && result && !sentTo && (
        <ReportGate result={result} host={host}>
          {result.sig ? (
            <FormEngine
              key={`rapport-${result.url}-${result.at}`}
              platformKey={platformKey}
              steps={flows.rapport.steps as Step[]}
              flow="rapport"
              variant="rapport"
              fallbackEmail={fallbackEmail}
              prefill={{ website: host }}
              extra={{ ...scanSummary, scan_report: signedReport, scan_sig: result.sig }}
              onSuccess={(c) => {
                setSentTo(c.email || "din mail");
                setKnown({ name: c.name || "", phone: c.phone || "", email: c.email || "", website: c.website || host });
                trackEvent("report_unlocked", { platform: platformKey });
                requestAnimationFrame(() => document.getElementById("rapport")?.scrollIntoView({ behavior: "smooth", block: "start" }));
              }}
            />
          ) : (
            <p className="scanresult__note">Rapporten kunne ikke laves denne gang. Tjek siden igen om lidt.</p>
          )}
          <p className="sender">{sender}</p>
        </ReportGate>
      )}

      <section className="section section--tint formsection" aria-labelledby="prisoverslag">
        <div className="wrap formsection__inner">
          <div>
            <div className="flowswitch" role="tablist" aria-label="Vælg hvad du vil have pris på">
              <button type="button" role="tab" aria-selected={flow === "fix"} className={flow === "fix" ? "is-on" : ""} onClick={() => setFlow("fix")}>
                Ret min hjemmeside
              </button>
              <button type="button" role="tab" aria-selected={flow === "ny"} className={flow === "ny" ? "is-on" : ""} onClick={() => setFlow("ny")}>
                Ny hjemmeside
              </button>
            </div>
            <h2 id="prisoverslag" className="h2">
              {flow === "fix" ? "Få fast pris på at få det rettet" : "Få pris på en ny hjemmeside"}
            </h2>
            <p className="intro">
              {flow === "fix"
                ? known
                  ? `Vi har sat flueben ved det, tjekket fandt, og dine oplysninger er udfyldt. Vælg, hvad der skal med, så får du en fast pris inden for 2 hverdage.`
                  : result
                  ? `Vi har sat flueben ved det, tjekket fandt på ${host}. Vælg, hvad der skal med, så får du en fast pris inden for 2 hverdage.`
                  : "Vælg, hvad der skal rettes, så får du en fast pris inden for 2 hverdage. Tjek gerne din side først, så sætter vi flueben for dig."
                : "Svar på et par korte spørgsmål om den nye side, så får du et prisoverslag inden for 2 hverdage. Helt uforpligtende."}
            </p>
          </div>
          <div className="hero__form" id="start">
            <FormEngine
              key={`${flow}-${result?.url ?? "none"}-${known ? "kendt" : "ny"}`}
              platformKey={platformKey}
              steps={flows[flow].steps as Step[]}
              flow={flow}
              variant={flow}
              successHref={`/tak?vej=${flow}`}
              fallbackEmail={fallbackEmail}
              prefill={known ?? (result ? { website: host } : undefined)}
              knownContact={!!known}
              initialAnswers={flow === "fix" && result ? ({ fixes: fixesFromScan(result) } as Answers) : undefined}
              extra={known ? { ...scanSummary, scan_rapport: "Ja – har hentet den fulde rapport" } : scanSummary}
            />
            <p className="sender">{sender}</p>
          </div>
        </div>
      </section>
    </>
  );
}
