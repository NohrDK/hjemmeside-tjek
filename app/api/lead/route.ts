import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { Resend } from "resend";
import { answerColumns, flows, marketingPotential, platform } from "@/lib/platform";
import type { Step } from "@/lib/form-schema";
import { labelFor, validators, type Answers } from "@/lib/form-schema";
import { appendRow, sheetsConfigured } from "@/lib/sheets";
import { verify } from "@/lib/scan-sign";
import { reportMail } from "@/lib/report-mail";
import type { ScanResult } from "@/lib/scan-types";

export const runtime = "nodejs";

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
/** Forhindrer formler i Google Sheets (=, +, -, @ i starten af en celle) */
const cell = (s: string) => (/^[=+\-@]/.test(s) ? `'${s}` : s);

type SendArgs = Parameters<Resend["emails"]["send"]>[0];

/**
 * Resend tillader kun få afsendelser i sekundet og returnerer { error } i stedet for at kaste.
 * Ved "rate limit" venter vi og prøver igen. idempotencyKey sikrer, at et nyt forsøg aldrig giver en dobbelt mail.
 */
async function sendWithRetry(resend: Resend, args: SendArgs, key: string, tries = 4) {
  let last: Awaited<ReturnType<Resend["emails"]["send"]>> | { data: null; error: unknown } = { data: null, error: null };
  for (let i = 0; i < tries; i++) {
    try {
      last = await resend.emails.send(args, { idempotencyKey: key });
    } catch (e) {
      last = { data: null, error: e };
    }
    const err = last.error as { name?: string; statusCode?: number } | null;
    if (!err) return last;
    const retryable = err.name === "rate_limit_exceeded" || err.statusCode === 429 || (err.statusCode ?? 0) >= 500;
    if (!retryable) return last;
    await new Promise((r) => setTimeout(r, 700 * (i + 1)));
  }
  return last;
}

const reportHits = new Map<string, number[]>();

const ATTR_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "landing_page", "referrer"] as const;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Ugyldig henvendelse." }, { status: 400 });
  }

  // Spam: udfyldt honeypot eller urealistisk hurtig udfyldning. Svar "ok", så bots ikke lærer noget.
  if (str(body.hp) || Number(body.elapsedMs) < 3000) return NextResponse.json({ ok: true });

  // Hvilken vej kom leadet ad? Svarene valideres mod netop det skema
  const flowKey = body.flow === "ny" ? "ny" : body.flow === "rapport" ? "rapport" : "fix";
  const steps = flows[flowKey].steps as unknown as Step[];

  // Svar: kun kendte trin og kendte værdier
  const rawAnswers = (body.answers ?? {}) as Record<string, unknown>;
  const answers: Answers = {};
  for (const step of steps) {
    if (step.type === "contact") continue;
    const allowed = new Set(step.options.map((o) => o.value));
    const v = rawAnswers[step.id];
    if (typeof v === "string" && allowed.has(v)) answers[step.id] = v;
    if (Array.isArray(v)) answers[step.id] = v.filter((x): x is string => typeof x === "string" && allowed.has(x));
  }

  const rawContact = (body.contact ?? {}) as Record<string, unknown>;
  const contact = {
    website: str(rawContact.website, 200),
    name: str(rawContact.name, 120),
    phone: str(rawContact.phone, 40),
    email: str(rawContact.email, 200).toLowerCase(),
  };
  const websiteStep = steps.find((x) => x.type === "contact");
  const websiteRequired = websiteStep?.type === "contact" && websiteStep.fields.some((f) => f.id === "website" && f.required);
  const websiteOk = contact.website ? validators.website(contact.website) : !websiteRequired;
  const valid =
    websiteOk && validators.name(contact.name) && validators.phone(contact.phone) &&
    validators.email(contact.email) && body.consent === true;
  if (!valid) return NextResponse.json({ error: "Der mangler oplysninger i formularen." }, { status: 400 });

  // Den fulde rapport sendes kun med et resultat, som vores egen scanner har signeret
  const rawReport = ((body.extra ?? {}) as Record<string, unknown>).scan_report;
  const report =
    flowKey === "rapport" && rawReport && typeof rawReport === "object" && verify(rawReport, ((body.extra ?? {}) as Record<string, unknown>).scan_sig)
      ? (rawReport as Omit<ScanResult, "screenshot" | "psiDetail" | "sig">)
      : null;
  if (report && Date.now() - Number(report.at || 0) > 24 * 60 * 60 * 1000)
    return NextResponse.json({ error: "Rapporten er udløbet. Tjek siden igen, og prøv så igen.", code: "R2" }, { status: 400 });
  if (flowKey === "rapport") {
    // Højst 5 rapporter pr. 10 minutter pr. IP, så rapportmailen ikke kan bruges til masseudsendelse
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "ukendt";
    const now = Date.now();
    const recent = (reportHits.get(ip) || []).filter((t) => now - t < 10 * 60_000);
    if (recent.length >= 5) return NextResponse.json({ error: "Vent lidt, og prøv igen.", code: "R3" }, { status: 429 });
    reportHits.set(ip, [...recent, now]);
  }
  if (flowKey === "rapport" && !report)
    return NextResponse.json({ error: "Rapporten er udløbet. Tjek siden igen, og prøv så igen.", code: "R1" }, { status: 400 });

  const rawAttr = (body.attribution ?? {}) as Record<string, unknown>;
  const attr: Record<string, string> = {};
  for (const k of ATTR_KEYS) attr[k] = str(rawAttr[k], 300);

  const variant = str(body.variant, 40) || "default";
  const label = (id: string) => labelFor(steps, id, answers[id]) || "–";
  const potential = marketingPotential(answers);
  const time = new Date().toLocaleString("da-DK", { timeZone: "Europe/Copenhagen" });

  // Svarene bygges ud fra platformens skema, så samme kode virker for alle tjek-platforme
  const answerRows: [string, string][] = steps
    .filter((x) => x.type !== "contact")
    .map((x) => [x.title.replace(/\?$/, ""), label(x.id)]);

  // Ekstra data fra siden, fx scannerens resultat (kun kendte nøgler, kort tekst)
  const rawExtra = (body.extra ?? {}) as Record<string, unknown>;
  const EXTRA_LABELS: Record<string, string> = {
    scan_url: "Tjekket side",
    scan_performance: "Hastighed på mobil",
    scan_seo: "Google (SEO)",
    scan_accessibility: "Tilgængelighed",
    scan_best_practices: "Teknik",
    scan_problems: "Fundne problemer",
    scan_facts: "Om siden",
    scan_rapport: "Fuld rapport",
  };
  const extraRows: [string, string][] = Object.entries(EXTRA_LABELS)
    .filter(([k]) => rawExtra[k] !== undefined && rawExtra[k] !== "")
    .map(([k, l]) => [l, String(rawExtra[k]).slice(0, k === "scan_problems" ? 1500 : 300)]);

  const rows: [string, string][] = [
    ["Vej", flows[flowKey].label],
    ["Marketingpotentiale", potential],
    ["Hjemmeside", contact.website || "–"],
    ["Navn", contact.name],
    ["Telefon", contact.phone],
    ["Mail", contact.email],
    ...answerRows,
    ...extraRows,
    ["Variant", variant],
    ["Kilde", [attr.utm_source, attr.utm_medium, attr.utm_campaign].filter(Boolean).join(" / ") || (attr.gclid ? "Google Ads" : attr.fbclid ? "Meta" : "–")],
    ["Annonce", attr.utm_content || "–"],
    ["Marketing-cookies", !platform.metaPixelId ? "Ingen Meta-pixel opsat endnu" : body.marketingConsent === true ? "Accepterede alle – sendt til Meta" : "Valgte kun nødvendige – sendt til Meta med pixel-id"],
    ["Landingsside", attr.landing_page || "–"],
  ];

  // 1) Google Sheet
  let sheetOk = false;
  if (sheetsConfigured()) {
    try {
      await appendRow(
        [
          time, platform.key, variant, contact.website, contact.name, contact.phone, contact.email,
          flows[flowKey].label,
          ...answerColumns.map((c) => (answers[c.id] !== undefined ? label(c.id) : "")),
          potential,
          // Arket har faste kolonner – "Om siden" står kun i mailen
          ...["scan_url", "scan_performance", "scan_seo", "scan_accessibility", "scan_best_practices", "scan_problems"].map((k) => String(rawExtra[k] ?? "").slice(0, 1500)),
          attr.utm_source, attr.utm_medium, attr.utm_campaign, attr.utm_content, attr.utm_term,
          attr.gclid, attr.fbclid, attr.landing_page, attr.referrer, "Ny", "", "",
          body.marketingConsent === true ? "Ja" : "Nej",
        ].map((v) => cell(String(v ?? "")))
      );
      sheetOk = true;
    } catch (e) {
      console.error("Google Sheets fejlede", e);
    }
  }

  // 2) Mail til dig og bekræftelse til kunden
  let mailOk = false;
  let mailErr = "";
  const apiKey = process.env.RESEND_API_KEY;
  // Rens værdien for typiske indtastningsfejl: anførselstegn og et afsluttende punktum/komma
  const from =
    (process.env.RESEND_FROM || "").trim().replace(/^["']|["']$/g, "").replace(/[.,;]+$/, "").trim() ||
    `${platform.name} <onboarding@resend.dev>`;
  const to = process.env.LEAD_TO_EMAIL || platform.company.email;
  if (apiKey) {
    const resend = new Resend(apiKey);
    const leadKey = str(body.eventId, 80) || crypto.randomUUID();
    const internal = await sendWithRetry(resend, {
      from,
      to,
      replyTo: contact.email,
      subject:
        flowKey === "rapport"
          ? `Fuld rapport: ${contact.website || contact.name} (${report?.overall ?? "?"}/100)`
          : `${flowKey === "ny" ? "Ny hjemmeside" : "Ret hjemmeside"}: ${contact.website || contact.name} (marketing: ${potential.split(" ")[0]})`,
      html: `<h2 style="font-family:sans-serif">Nyt ${platform.leadNoun}</h2><table cellpadding="6" style="border-collapse:collapse;font-family:sans-serif">${rows
        .map(([k, v]) => `<tr><td style="color:#566866;vertical-align:top">${esc(k)}</td><td>${esc(v)}</td></tr>`)
        .join("")}</table><p style="font-family:sans-serif">Ring inden for ${platform.responseTime}.</p>`,
      text: rows.map(([k, v]) => `${k}: ${v}`).join("\n"),
    }, `lead-${leadKey}`);
    if (internal.error) {
      console.error("Resend-fejl", { from, to, error: internal.error });
      // Kun en kort kode til brugeren – den fulde besked fra Resend står i Vercel → Logs
      const e = internal.error as { statusCode?: number };
      mailErr = String(e.statusCode ?? "ukendt");
    }
    else mailOk = true;

    const first = contact.name.split(" ")[0];
    const c = platform.company;
    const footer = `${platform.sender} ${c.name}, CVR ${c.cvr}, ${c.street}, ${c.zip} ${c.city}.`;
    const mailToCustomer = report
      ? (() => {
          const m = reportMail(report, { first, siteUrl: platform.url, bookingUrl: platform.bookingUrl, phone: c.phone, footer });
          return { subject: m.subject, html: m.html, text: m.text };
        })()
      : null;
    const confirmation = await sendWithRetry(resend, {
        from,
        to: contact.email,
        replyTo: to,
        ...(mailToCustomer ?? {}),
        subject: mailToCustomer ? mailToCustomer.subject : flowKey === "ny" ? "Vi går i gang med dit prisoverslag" : "Vi går i gang med prisen på dine rettelser",
        text: mailToCustomer ? mailToCustomer.text : `Hej ${first}

Tak for din henvendelse. ${flowKey === "ny" ? "Vi går i gang med dit prisoverslag på en ny hjemmeside" : `Vi går i gang med en fast pris på at rette ${contact.website || "din hjemmeside"}`}.

Inden for ${platform.responseTime} får du prisen på mail, og vi ringer fra ${c.phone} og gennemgår den kort med dig. Det er gratis og uforpligtende.
${platform.bookingUrl ? `\nVil du selv vælge et tidspunkt, kan du booke her: ${platform.bookingUrl}\n` : ""}
Har du spørgsmål i mellemtiden, kan du bare svare på denne mail.

Venlig hilsen
${platform.name}

${footer}`,
    }, `confirm-${leadKey}`);
    // Resend kaster ikke ved fejl – den returnerer { error }. Log den, så den kan ses i Vercel → Logs.
    if (confirmation.error) console.error("Bekræftelsesmail til kunden fejlede", { from, error: confirmation.error });
    if (from.includes("resend.dev"))
      console.warn("RESEND_FROM er ikke sat – testafsenderen kan kun sende til Resend-kontoens egen mail");
  }

  if (!sheetOk && !mailOk) {
    // Kort fejlkode uden persondata eller nøgler, så fejlen kan findes uden adgang til loggen
    const code = !apiKey ? "M0" : `M${mailErr || "x"}`;
    console.error("Lead kunne hverken gemmes i Sheets eller sendes på mail", { website: contact.website, code });
    return NextResponse.json({ error: "Henvendelsen blev ikke sendt.", code }, { status: 502 });
  }

  // 3) Meta Conversions API – kun med marketingsamtykke
  const pixel = platform.metaPixelId;
  const token = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  // Alle leads sendes til Meta (legitim interesse, se privatlivspolitikken).
  // Cookie-id'er (fbp/fbc) findes kun, når der er givet samtykke, så de sendes kun i de tilfælde.
  const consented = body.marketingConsent === true;
  let capi = "sprunget-over";
  if (!pixel) capi = "mangler-pixel";
  else if (!token) capi = "mangler-token";
  else {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const phone = contact.phone.replace(/\D/g, "");
    const payload: Record<string, unknown> = {
      data: [
        {
          event_name: "Lead",
          event_time: Math.floor(Date.now() / 1000),
          event_id: str(body.eventId, 80),
          action_source: "website",
          event_source_url: str(body.pageUrl, 500),
          user_data: {
            em: [sha(contact.email)],
            ph: [sha(phone.length === 8 ? `45${phone}` : phone)],
            fn: [sha(contact.name.split(" ")[0].toLowerCase())],
            country: [sha("dk")],
            client_ip_address: ip,
            client_user_agent: req.headers.get("user-agent") || undefined,
            // Pixlen kører for alle, så fbp/fbc sendes med, når de findes – det giver bedre matchning i Meta
            fbp: str(body.fbp, 200) || undefined,
            fbc: str(body.fbc, 300) || undefined,
          },
        },
      ],
    };
    const testCode = process.env.META_TEST_EVENT_CODE?.trim();
    if (testCode) payload.test_event_code = testCode;
    try {
      const res = await fetch(`https://graph.facebook.com/v25.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const out = (await res.json().catch(() => ({}))) as { events_received?: number; error?: { message?: string; code?: number } };
      if (res.ok) capi = `ok${testCode ? "-test" : ""}${consented ? "" : "-uden-cookies"}:${out.events_received ?? "?"}`;
      else {
        capi = `fejl-${out.error?.code ?? res.status}: ${(out.error?.message || "").slice(0, 120)}`;
        console.error("Meta CAPI svarede med fejl", { status: res.status, error: out.error });
      }
    } catch (e) {
      capi = "netvaerksfejl";
      console.error("Meta CAPI fejlede", e);
    }
  }

  // capi-status indeholder ingen persondata og bruges til fejlsøgning (ses i browserens netværksfane)
  return NextResponse.json({ ok: true, capi });
}
