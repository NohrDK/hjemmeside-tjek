/**
 * Generisk skema for tjek-formularer. Hver platform beskriver sine trin her,
 * og FormEngine bygger formularen ud fra det.
 */

export type Answers = Record<string, string | string[]>;

export type Option = { value: string; label: string; hint?: string };

type BaseStep = {
  id: string;
  title: string;
  hint?: string;
  /** Spring trinnet over, hvis svaret på et tidligere trin er en af disse værdier (deklarativt, så det kan sendes til browseren) */
  skipIf?: { step: string; in: string[] };
};

export type SingleStep = BaseStep & { type: "single"; options: Option[] };
export type MultiStep = BaseStep & { type: "multi"; options: Option[]; optional?: boolean };
export type ContactStep = BaseStep & {
  type: "contact";
  fields: ContactField[];
  consentText: string;
  submitLabel: string;
  /** Almindelig sætning om afsender, vist på sidste trin */
  senderNote?: string;
  /** Kort oplysning om databehandling, vist under samtykke-feltet */
  privacyNote?: string;
};

export type ContactField = {
  id: "website" | "company" | "name" | "phone" | "email";
  label: string;
  type: "text" | "tel" | "email" | "url";
  autoComplete: string;
  placeholder?: string;
  required: boolean;
  error: string;
};

export type Step = SingleStep | MultiStep | ContactStep;

export function activeSteps(steps: Step[], answers: Answers) {
  return steps.filter((s) => {
    if (!s.skipIf) return true;
    const v = answers[s.skipIf.step];
    const vals = Array.isArray(v) ? v : v ? [v] : [];
    return !vals.some((x) => s.skipIf!.in.includes(x));
  });
}

export function labelFor(steps: Step[], stepId: string, value: string | string[] | undefined) {
  const step = steps.find((s) => s.id === stepId);
  if (!step || step.type === "contact" || value === undefined) return Array.isArray(value) ? value.join(", ") : value ?? "";
  const map = new Map(step.options.map((o) => [o.value, o.label]));
  return Array.isArray(value) ? value.map((v) => map.get(v) ?? v).join(", ") : map.get(value) ?? value;
}

export const validators = {
  // Kræver et rigtigt domæne: navn + kendt endelse (2–6 bogstaver eller en af de længere, fx .online).
  // Afviser fx "Agnes.Dalsgaard", som den gamle regel lukkede igennem.
  website: (v: string) => {
    const host = v.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].toLowerCase();
    const m = host.match(/^(?:[a-z0-9æøå](?:[a-z0-9æøå-]*[a-z0-9æøå])?\.)+([a-z]{2,})$/);
    if (!m) return false;
    const tld = m[1];
    return tld.length <= 6 || ["online", "agency", "studio", "design", "digital", "marketing", "company", "consulting"].includes(tld);
  },
  company: (v: string) => v.trim().length > 1,
  name: (v: string) => v.trim().length > 1,
  phone: (v: string) => v.replace(/\D/g, "").length >= 8,
  email: (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
};
