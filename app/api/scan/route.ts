import { NextResponse } from "next/server";
import { validators } from "@/lib/form-schema";
import { overallScore, psiFindings, runHtml, runPsi } from "@/lib/scan";
import type { Finding, ScanResult } from "@/lib/scan-types";
import { reportPart, sign } from "@/lib/scan-sign";

export type { ScanResult } from "@/lib/scan-types";

export const runtime = "nodejs";
// PageSpeed Insights tager typisk 10–40 sekunder
export const maxDuration = 60;

const cache = new Map<string, { at: number; data: ScanResult }>();
const hits = new Map<string, number[]>();
const CACHE_MS = 60 * 60 * 1000;

function normalize(input: string) {
  const raw = input.trim().replace(/^https?:\/\//i, "");
  return `https://${raw.replace(/\/+$/, "") || raw}`;
}

const order = { bad: 0, warn: 1, ok: 2 } as const;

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

  // Usynligt bot-filter (Cloudflare Turnstile). Slås til, når TURNSTILE_SECRET_KEY er sat i Vercel.
  const tsSecret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (tsSecret) {
    const token = req.headers.get("x-turnstile-token") || "";
    let human = false;
    if (token) {
      try {
        const v = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
          method: "POST",
          body: new URLSearchParams({ secret: tsSecret, response: token, remoteip: ip }),
        });
        const out = (await v.json()) as { success?: boolean; "error-codes"?: string[] };
        human = out.success === true;
        if (!human) console.warn("Turnstile afviste scanning", { codes: out["error-codes"] });
      } catch (e) {
        // Svarer Cloudflare ikke, lukker vi hellere en enkelt igennem end at stoppe rigtige besøgende
        console.error("Turnstile kunne ikke kontaktes", e);
        human = true;
      }
    }
    if (!human)
      return NextResponse.json({ error: "Vi kunne ikke bekræfte, at du ikke er en robot. Genindlæs siden, og prøv igen." }, { status: 403 });
  }

  const cached = cache.get(url);
  if (cached && now - cached.at < CACHE_MS) return NextResponse.json(cached.data);

  const psiP = runPsi(url).then(psiFindings);
  const htmlP = runHtml(url, () => psiP.then((p) => ({ requestUrls: p.requestUrls, thirdParties: p.thirdParties })).catch(() => null));
  const [psi, html] = await Promise.allSettled([psiP, htmlP]);

  if (psi.status === "rejected" && html.status === "rejected") {
    console.error("Scan fejlede", { url, psi: String(psi.reason), html: String(html.reason) });
    return NextResponse.json({ error: "Vi kunne ikke åbne hjemmesiden. Tjek adressen, og prøv igen." }, { status: 502 });
  }
  if (psi.status === "rejected") console.error("PageSpeed fejlede", { url, error: String(psi.reason) });
  if (html.status === "rejected") console.error("HTML-tjek fejlede", { url, error: String(html.reason) });

  const p = psi.status === "fulfilled" ? psi.value : null;
  const h = html.status === "fulfilled" ? html.value : null;
  const findings: Finding[] = [...(p?.findings ?? []), ...(h?.findings ?? [])].sort((a, b) => order[a.status] - order[b.status]);

  const data: ScanResult = {
    url: h?.finalUrl?.replace(/\/$/, "") || url,
    scores: p?.scores ?? null,
    overall: overallScore(p?.scores ?? null, findings),
    metrics: p?.metrics ?? [],
    field: p?.field,
    screenshot: p?.screenshot,
    cms: h?.cms || undefined,
    tracking: h?.tracking ?? [],
    findings,
    at: now,
    ...(psi.status === "rejected"
      ? {
          psiError: "Googles hastighedsmåling svarede ikke denne gang.",
          psiDetail: String(psi.reason).replace(/key=[^&\s]+/g, "key=***").slice(0, 200),
        }
      : {}),
  };
  data.sig = sign(reportPart(data));
  // Gem kun fulde resultater, så en midlertidig fejl hos Google ikke hænger ved i en time
  if (p && h) cache.set(url, { at: now, data });
  return NextResponse.json(data);
}
