"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  activeSteps,
  validators,
  type Answers,
  type ContactStep,
  type Step,
} from "@/lib/form-schema";
import { getCookie, readAttribution, trackEvent, trackLead } from "@/lib/tracking";
import { hasMarketingConsent } from "@/lib/consent";

type Props = {
  platformKey: string;
  steps: Step[];
  variant?: string;
  successHref?: string;
  endpoint?: string;
  fallbackEmail: string;
  /** Forudfyldte kontaktfelter, fx hjemmesiden fra scanneren */
  prefill?: Record<string, string>;
  /** Ekstra data, der sendes med henvendelsen, fx scannerens resultat */
  extra?: Record<string, unknown>;
  /** Forvalgte svar, fx rettelser fundet af scanneren */
  initialAnswers?: Answers;
  /** Hvilken vej gennem siden (fx "fix" eller "ny"), sendes med henvendelsen */
  flow?: string;
  /** Kontaktoplysningerne er allerede givet (fx ved den fulde rapport) – vis dem som en kort opsummering */
  knownContact?: boolean;
  /** Bliv på siden efter afsendelse i stedet for at gå til takkesiden */
  onSuccess?: (contact: Record<string, string>) => void;
};

type Contact = Record<string, string>;

export default function FormEngine({
  platformKey,
  steps,
  variant = "default",
  successHref = "/tak",
  endpoint = "/api/lead",
  fallbackEmail,
  prefill,
  extra,
  initialAnswers,
  flow,
  onSuccess,
  knownContact = false,
}: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>(initialAnswers ?? {});
  const [contact, setContact] = useState<Contact>(prefill ?? {});
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");
  const [editing, setEditing] = useState(!knownContact);
  const [index, setIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState("");
  const started = useRef<number | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const visible = useMemo(() => activeSteps(steps, answers), [steps, answers]);
  const step = visible[Math.min(index, visible.length - 1)];
  const total = visible.length;
  const pos = Math.min(index, total - 1);

  function markStarted() {
    if (started.current === null) {
      started.current = Date.now();
      trackEvent("form_start", { platform: platformKey, variant });
    }
  }

  function goTo(i: number, focus = true) {
    setErrors({});
    setIndex(i);
    if (focus) requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  }

  function complete(nextAnswers: Answers) {
    trackEvent("form_step_complete", { platform: platformKey, variant, step: step.id, step_number: pos + 1 });
    // Antallet af synlige trin kan ændre sig ud fra svaret, så find næste trin i den nye liste.
    const nextVisible = activeSteps(steps, nextAnswers);
    const currentIdx = nextVisible.findIndex((s) => s.id === step.id);
    goTo(Math.min(currentIdx + 1, nextVisible.length - 1));
  }

  function chooseSingle(value: string) {
    markStarted();
    const next = { ...answers, [step.id]: value };
    setAnswers(next);
    clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(() => complete(next), 220);
  }

  function toggleMulti(value: string) {
    markStarted();
    const cur = (answers[step.id] as string[] | undefined) ?? [];
    setAnswers({ ...answers, [step.id]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] });
  }

  async function submit(s: ContactStep) {
    const e: Record<string, string> = {};
    for (const f of s.fields) {
      const v = contact[f.id] ?? "";
      if ((f.required || v) && !validators[f.id](v)) e[f.id] = f.error;
    }
    if (!consent) e.consent = "Sæt flueben, så vi må kontakte dig om tjekket";
    setErrors(e);
    if (Object.keys(e).some((k) => k !== "consent")) setEditing(true);
    if (Object.keys(e).length) {
      document.getElementById(`f-${Object.keys(e)[0]}`)?.focus();
      return;
    }

    setSending(true);
    setServerError("");
    const eventId = crypto.randomUUID();
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: platformKey,
          variant,
          answers,
          contact,
          consent,
          hp,
          elapsedMs: Date.now() - (started.current ?? Date.now()),
          eventId,
          marketingConsent: hasMarketingConsent(),
          fbp: getCookie("_fbp"),
          fbc: getCookie("_fbc"),
          pageUrl: location.origin + location.pathname,
          attribution: readAttribution(),
          extra,
          flow,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(`${body.error || "Henvendelsen blev ikke sendt."}${body.code ? ` (fejlkode: ${body.code})` : ""}`);
      }
      trackLead(eventId, { platform: platformKey, variant });
      if (onSuccess) {
        setSending(false);
        onSuccess(contact);
      } else router.push(successHref);
    } catch (err) {
      setServerError(`${(err as Error).message} Prøv igen, eller skriv til ${fallbackEmail}.`);
      setSending(false);
    }
  }

  function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (step.type === "contact") return void submit(step);
    if (step.type === "multi") {
      if (!step.optional && !((answers[step.id] as string[]) ?? []).length)
        return setErrors({ [step.id]: "Vælg mindst ét svar for at fortsætte" });
      return complete(answers);
    }
    if (step.type === "single" && !answers[step.id]) setErrors({ [step.id]: "Vælg et svar for at fortsætte" });
  }

  const errId = (id: string) => (errors[id] ? `err-${id}` : undefined);

  return (
    <form className="engine" onSubmit={onSubmit} noValidate onFocus={markStarted}>
      <div className="engine__top">
        <p className="engine__count" aria-live="polite">
          {total > 1 ? `Trin ${pos + 1} af ${total}` : "Gratis og uforpligtende"}
        </p>
        <div className="engine__bar" aria-hidden="true">
          <span style={{ width: `${((pos + 1) / total) * 100}%` }} />
        </div>
      </div>

      <div className="hp" aria-hidden="true">
        <label>
          Lad dette felt være tomt
          <input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
        </label>
      </div>

      <fieldset className="engine__step" key={step.id} aria-describedby={errId(step.id)}>
        <legend className="engine__legend">
          <h2 className="engine__title" ref={titleRef} tabIndex={-1}>
            {step.type === "contact" && !editing ? "Skal vi sende prisen hertil?" : step.title}
          </h2>
        </legend>
        {step.hint && <p className="engine__hint">{step.hint}</p>}

        {step.type === "single" && (
          <div className="cards" role="radiogroup">
            {step.options.map((o) => (
              <label key={o.value} className="card">
                <input
                  type="radio"
                  name={step.id}
                  value={o.value}
                  checked={answers[step.id] === o.value}
                  onChange={() => chooseSingle(o.value)}
                  onClick={() => answers[step.id] === o.value && chooseSingle(o.value)}
                />
                <span className="card__box">
                  <span className="card__dot" aria-hidden="true" />
                  {o.label}
                </span>
              </label>
            ))}
          </div>
        )}

        {step.type === "multi" && (
          <div className="cards">
            {step.options.map((o) => {
              const checked = ((answers[step.id] as string[]) ?? []).includes(o.value);
              return (
                <label key={o.value} className="card">
                  <input type="checkbox" value={o.value} checked={checked} onChange={() => toggleMulti(o.value)} />
                  <span className="card__box card__box--multi">
                    <span className="card__tick" aria-hidden="true">
                      <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
                    </span>
                    {o.label}
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {step.type === "contact" && (
          <div className="engine__fields">
            {!editing && step.fields.every((f) => !f.required || validators[f.id](contact[f.id] ?? "")) ? (
              <div className="known">
                <p className="known__label">Dine oplysninger</p>
                <p className="known__data">
                  <strong>{contact.name}</strong>
                  <br />
                  {contact.email}
                  <br />
                  {contact.phone}
                  {contact.website && (
                    <>
                      <br />
                      {contact.website}
                    </>
                  )}
                </p>
                <button type="button" className="known__edit" onClick={() => setEditing(true)}>
                  Ret oplysninger
                </button>
              </div>
            ) : (
              step.fields.map((f) => (
              <div className="field" key={f.id}>
                <label htmlFor={`f-${f.id}`}>{f.label}</label>
                <input
                  id={`f-${f.id}`}
                  type={f.type === "url" ? "text" : f.type}
                  inputMode={f.type === "url" ? "url" : f.type === "tel" ? "tel" : f.type === "email" ? "email" : undefined}
                  autoComplete={f.autoComplete}
                  placeholder={f.placeholder}
                  value={contact[f.id] ?? ""}
                  onChange={(e) => setContact({ ...contact, [f.id]: e.target.value })}
                  aria-invalid={errors[f.id] ? true : undefined}
                  aria-describedby={errId(f.id)}
                />
                {errors[f.id] && (
                  <p id={`err-${f.id}`} className="field__err">
                    {errors[f.id]}
                  </p>
                )}
              </div>
            ))
            )}
            <div className="field">
              <label className="check">
                <input
                  id="f-consent"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  aria-invalid={errors.consent ? true : undefined}
                  aria-describedby={errId("consent")}
                />
                <span>
                  {step.consentText} Læs <Link href="/privatlivspolitik" target="_blank">privatlivspolitikken</Link>.
                </span>
              </label>
              {errors.consent && (
                <p id="err-consent" className="field__err">
                  {errors.consent}
                </p>
              )}
            </div>
            {step.senderNote && <p className="engine__note">{step.senderNote}</p>}
            {step.privacyNote && (
              <p className="engine__privacy">
                {step.privacyNote} <Link href="/privatlivspolitik" target="_blank">Læs mere</Link>
              </p>
            )}
          </div>
        )}

        {errors[step.id] && (
          <p id={`err-${step.id}`} className="field__err">
            {errors[step.id]}
          </p>
        )}
      </fieldset>

      {serverError && (
        <p className="formerror" role="alert">
          {serverError}
        </p>
      )}

      <div className="engine__actions">
        {pos > 0 && (
          <button type="button" className="btn btn--ghost" onClick={() => goTo(pos - 1)} disabled={sending}>
            Tilbage
          </button>
        )}
        {step.type === "multi" && (
          <button type="submit" className="btn">
            {((answers[step.id] as string[]) ?? []).length || !step.optional ? "Fortsæt" : "Spring over"}
          </button>
        )}
        {step.type === "single" && answers[step.id] && (
          <button type="submit" className="btn btn--ghost" onClick={() => complete(answers)}>
            Fortsæt
          </button>
        )}
        {step.type === "contact" && (
          <button type="submit" className="btn btn--wide" disabled={sending}>
            {sending ? "Sender…" : step.submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}
