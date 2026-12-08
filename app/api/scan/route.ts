import { NextResponse } from "next/server";
import { lookup } from "dns/promises";
import { validators } from "@/lib/form-schema";

export const runtime = "nodejs";
// PageSpeed Insights tager typisk 10–30 sekunder
export const maxDuration = 60;

type Check = { id: string; label: string; ok: boolean; info: string };
export type ScanResult = {
  url: string;
  scores: { performance: number; seo: number; accessibility: number; bestPractices: number } | null;
  metrics: { lcp?: string; fcp?: string; cls?: string } ;
  checks: Check[];
  psiError?: string;
  /** Googles egen fejlbesked – vises ikke på siden, men kan ses i browserens netværksfane */
  psiDetail?: string;
};

const cache = new Map<string, { at: number; data: ScanResult }>();
const hits = new Map<string, number[]>();
const CACHE_MS = 60 * 60 * 1000;

function normalize(input: string) {
  const raw = input.trim().replace(/^https?:\/\//i, "");
  return `https://${raw.replace(/\/+$/, "") || raw}`;
}

async function withTimeout<T>(p: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await p(c.signal);
  } finally {
    clearTimeout(t);
  }
}

async function runPsi(url: string) {
  const params = new URLSearchParams({ url, strategy: "mobile", locale: "da" });
  for (const c of ["performance", "seo", "accessibility", "best-practices"]) params.append("category", c);
  if (process.env.PAGESPEED_API_KEY) params.set("key", process.env.PAGESPEED_API_KEY);
  const res = await withTimeout(
    (signal) => fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params}`, { signal }),
    55000
  );
  const json = (await res.json()) as {
    lighthouseResult?: { categories: Record<string, { score: number | null }>; audits: Record<string, { displayValue?: string }> };
    error?: { message?: string };
  };
  if (!res.ok || !json.lighthouseResult) throw new Error(json.error?.message || `PageSpeed ${res.status}`);
  const cat = json.lighthouseResult.categories;
  const pct = (k: string) => Math.round((cat[k]?.score ?? 0) * 100);
  const a = json.lighthouseResult.audits;
  return {
    scores: { performance: pct("performance"), seo: pct("seo"), accessibility: pct("accessibility"), bestPractices: pct("best-practices") },
    metrics: {
      lcp: a["largest-contentful-paint"]?.displayValue,
      fcp: a["first-contentful-paint"]?.displayValue,
      cls: a["cumulative-layout-shift"]?.displayValue,
    },
  };
}

/** Afvis domæner, der peger på interne adresser (beskytter serveren mod misbrug) */
async function isPublicHost(url: string) {
  try {
    const host = new URL(url).hostname;
    const addrs = await lookup(host, { all: true });
    return addrs.every(({ address: a }) =>
      !/^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(a) &&
      !/^(::1|fc|fd|fe80)/i.test(a)
    );
  } catch {
    return false;
  }
}

async function runHtml(url: string): Promise<Check[]> {
  // Følg omdirigeringer manuelt, så hvert hop kan tjekkes, før vi henter det
  let current = url;
  let res: Response | null = null;
  for (let hop = 0; hop < 5; hop++) {
    if (!(await isPublicHost(current))) throw new Error("Ikke en offentlig adresse");
    const target = current;
    res = await withTimeout(
      (signal) =>
        fetch(target, {
          signal,
          redirect: "manual",
          headers: { "User-Agent": "Mozilla/5.0 (compatible; HjemmesideTjek/1.0; +https://www.hjemmeside-tjekket.dk)" },
        }),
      10000
    );
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current).toString();
      continue;
    }
    break;
  }
  if (!res) throw new Error("Intet svar");
  const finalUrl = current;
  const html = (await res.text()).slice(0, 1_500_000);
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
  const desc = html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i)?.[1] ?? "";
  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  const tel = /href=["']tel:/i.test(html);
  const form = /<form[\s>]/i.test(html) || /calendly|typeform|hubspot|formspree|wpforms|gravityforms|contact-form-7|elementor-form/i.test(html);
  const viewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  return [
    { id: "https", label: "Sikker forbindelse (HTTPS)", ok: finalUrl.startsWith("https://"), info: finalUrl.startsWith("https://") ? "Siden er krypteret." : "Browsere viser 'Ikke sikker' ved siden." },
    { id: "tel", label: "Telefonnummer kan trykkes på", ok: tel, info: tel ? "Mobilbrugere kan ringe med ét tryk." : "På mobil skal man kopiere nummeret for at ringe." },
    { id: "form", label: "Kontaktformular på forsiden", ok: form, info: form ? "Der er en formular eller booking på forsiden." : "Vi fandt ingen formular på forsiden." },
    { id: "title", label: "Sidetitel til Google", ok: title.length >= 15 && title.length <= 70, info: title ? `"${title.slice(0, 70)}"` : "Siden mangler en titel." },
    { id: "desc", label: "Beskrivelse til Google", ok: desc.length >= 50 && desc.length <= 170, info: desc ? `${desc.length} tegn` : "Siden mangler en beskrivelse til søgeresultatet." },
    { id: "h1", label: "Én tydelig hovedoverskrift", ok: h1 === 1, info: h1 === 0 ? "Siden har ingen hovedoverskrift (H1)." : h1 === 1 ? "Siden har én hovedoverskrift." : `Siden har ${h1} hovedoverskrifter.` },
    { id: "viewport", label: "Tilpasset mobil", ok: viewport, info: viewport ? "Siden er sat op til mobilskærme." : "Siden er ikke sat op til mobil." },
  ];
}

export async function GET(req: Request) {
  const input = new URL(req.url).searchParams.get("url") || "";
  if (!validators.website(input)) {
    return NextResponse.json({ error: "Skriv adressen på hjemmesiden, fx dinvirksomhed.dk" }, { status: 400 });
  }
  const url = normalize(input);

  // Enkel beskyttelse mod misbrug: højst 6 scanninger pr. minut pr. IP
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "ukendt";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 6) return NextResponse.json({ error: "Vent et øjeblik, og prøv igen." }, { status: 429 });
  hits.set(ip, [...recent, now]);

  const cached = cache.get(url);
  if (cached && now - cached.at < CACHE_MS) return NextResponse.json(cached.data);

  const [psi, html] = await Promise.allSettled([runPsi(url), runHtml(url)]);
  if (psi.status === "rejected" && html.status === "rejected") {
    console.error("Scan fejlede", { url, psi: String(psi.reason), html: String(html.reason) });
    return NextResponse.json({ error: "Vi kunne ikke åbne hjemmesiden. Tjek adressen, og prøv igen." }, { status: 502 });
  }

  const data: ScanResult = {
    url,
    scores: psi.status === "fulfilled" ? psi.value.scores : null,
    metrics: psi.status === "fulfilled" ? psi.value.metrics : {},
    checks: html.status === "fulfilled" ? html.value : [],
    ...(psi.status === "rejected"
      ? {
          psiError: "Googles måling svarede ikke denne gang.",
          psiDetail: String(psi.reason).replace(/key=[^&\s]+/g, "key=***").slice(0, 200),
        }
      : {}),
  };
  if (psi.status === "rejected") console.error("PageSpeed fejlede", { url, error: String(psi.reason) });
  // Gem kun fulde resultater, så en midlertidig fejl hos Google ikke hænger ved i en time
  if (data.scores) cache.set(url, { at: now, data });
  return NextResponse.json(data);
}
